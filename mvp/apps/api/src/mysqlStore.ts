import bcrypt from 'bcryptjs';
import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import { calculateInventoryLines, calculateSalesLines, calculateSystemInventoryLines, createOperationalFlags } from './calculations.js';
import { beverageSalesEntityId, DemoStore, SYSTEM_EMAIL, SYSTEM_NAME, type AdjustmentInput, type BeverageSalesInput, type InventoryItemInput, type MenuInput, type PurchaseInput, type ShiftInput, type StockCorrection, type UserInput } from './store.js';
import type { AuditLog, InventoryLine, Purchase, ReportFlag, Role, SalesLine, ShiftReport, StockAdjustment, StockMovement } from './types.js';
import { assertQuantityMatchesUnit } from './quantity.js';

type Row = RowDataPacket & Record<string, unknown>;
type DraftInput = { sales: unknown[]; inventory: unknown[]; shiftNote?: string };

export class MySqlStore extends DemoStore {
  private pool: Pool;

  constructor(mysqlUrl: string) {
    super(false);
    this.pool = mysql.createPool({
      uri: mysqlUrl,
      connectionLimit: 8,
      decimalNumbers: true,
      dateStrings: true,
      enableKeepAlive: true,
    });
  }

  override async initialize() {
    await this.pool.query('SELECT 1');
    try {
      await this.ensureSystemUser();
      await this.reload();
    } catch (error) {
      if (hasCode(error, 'ER_NO_SUCH_TABLE')) {
        throw new Error('Struktur database belum terbaru. Jalankan: npm.cmd run db:setup -w @moodstation/api', { cause: error });
      }
      throw error;
    }
    console.log(`MySQL persistence ready (${this.users.length} users, ${this.reports.length} reports).`);
  }

  /** Waktu pembuatan akun ini menandai kapan kirim otomatis mulai berlaku pada database. */
  private async ensureSystemUser() {
    const find = () => this.pool.query<Row[]>('SELECT UNIX_TIMESTAMP(created_at) AS since FROM users WHERE email = ?', [SYSTEM_EMAIL]);
    let [rows] = await find();
    if (!rows[0]) {
      await this.pool.execute(
        `INSERT IGNORE INTO users (role_id, full_name, username, email, password_hash, is_active, must_change_password)
         SELECT id, ?, ?, ?, '!', FALSE, FALSE FROM roles WHERE code = 'STAFF'`,
        [SYSTEM_NAME, SYSTEM_EMAIL, SYSTEM_EMAIL],
      );
      [rows] = await find();
    }
    if (!rows[0]) throw new Error('Role STAFF belum tersedia. Jalankan: npm.cmd run db:setup -w @moodstation/api');
    this.autoSubmitSince = new Date(num(rows[0].since) * 1000);
  }

  override async close() {
    await this.pool.end();
  }

  override async createDraft(userId: number, shiftId: number, operationalDate: string) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [existingRows] = await connection.query<Row[]>(
        'SELECT id, status FROM shift_reports WHERE operational_date = ? AND shift_id = ? LIMIT 1 FOR UPDATE',
        [operationalDate, shiftId],
      );
      let reportId = Number(existingRows[0]?.id || 0);
      if (reportId && String(existingRows[0].status) === 'CANCELLED') {
        await connection.execute('DELETE FROM report_flags WHERE shift_report_id = ?', [reportId]);
        await connection.execute('DELETE FROM sales_report_lines WHERE shift_report_id = ?', [reportId]);
        await connection.execute('DELETE FROM inventory_report_lines WHERE shift_report_id = ?', [reportId]);
        await connection.execute(
          `UPDATE shift_reports SET submitted_by = ?, status = 'DRAFT', shift_note = NULL, late_reason = NULL,
             total_sales_amount = 0, total_commission_amount = 0, submitted_at = NULL,
             recorded_at = NULL, cancellation_reason = NULL, record_version = record_version + 1
           WHERE id = ?`,
          [userId, reportId],
        );
        for (const item of this.inventoryItems.filter((candidate) => candidate.isActive)) {
          const openingQty = this.currentInventoryQuantity(item.id);
          await connection.execute(
            `INSERT INTO inventory_report_lines (
              shift_report_id, inventory_item_id, item_code_snapshot, item_name_snapshot,
              category_snapshot, unit_snapshot, opening_qty, incoming_qty, outgoing_qty,
              actual_ending_qty, minimum_stock_snapshot, variance_tolerance_snapshot
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)`,
            [reportId, item.id, item.code, item.name, item.category, item.unit, openingQty, openingQty, item.minimumStock, item.varianceTolerance],
          );
        }
        await connection.execute(
          `INSERT INTO report_status_history (shift_report_id, from_status, to_status, changed_by, reason)
           VALUES (?, 'CANCELLED', 'DRAFT', ?, 'Draft diaktifkan kembali untuk staff yang membuka shift.')`,
          [reportId, userId],
        );
        await this.insertAudit(connection, userId, 'REACTIVATE', 'shift_report', reportId, { status: 'CANCELLED' }, { status: 'DRAFT', operationalDate, shiftId });
      }
      if (!reportId) {
        const reportNo = `SR-${operationalDate.replaceAll('-', '')}-${String(shiftId).padStart(2, '0')}`;
        const [result] = await connection.execute<ResultSetHeader>(
          `INSERT INTO shift_reports (report_no, operational_date, shift_id, submitted_by, status)
           VALUES (?, ?, ?, ?, 'DRAFT')`,
          [reportNo, operationalDate, shiftId, userId],
        );
        reportId = result.insertId;
        for (const item of this.inventoryItems.filter((candidate) => candidate.isActive)) {
          const openingQty = this.currentInventoryQuantity(item.id);
          await connection.execute(
            `INSERT INTO inventory_report_lines (
              shift_report_id, inventory_item_id, item_code_snapshot, item_name_snapshot,
              category_snapshot, unit_snapshot, opening_qty, incoming_qty, outgoing_qty,
              actual_ending_qty, minimum_stock_snapshot, variance_tolerance_snapshot
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)`,
            [reportId, item.id, item.code, item.name, item.category, item.unit, openingQty, openingQty, item.minimumStock, item.varianceTolerance],
          );
        }
        await connection.execute(
          `INSERT INTO report_status_history (shift_report_id, from_status, to_status, changed_by, reason)
           VALUES (?, NULL, 'DRAFT', ?, 'Draft dibuat pada shift yang diizinkan sistem.')`,
          [reportId, userId],
        );
        await this.insertAudit(connection, userId, 'CREATE', 'shift_report', reportId, null, { operationalDate, shiftId, status: 'DRAFT' });
      }
      await connection.commit();
      await this.reload();
      return this.requireReport(reportId);
    } catch (error) {
      await connection.rollback();
      if (isDuplicateKey(error)) {
        await this.reload();
        const existing = this.reports.find((report) => report.operationalDate === operationalDate && report.shiftId === shiftId);
        if (existing) return existing;
      }
      throw error;
    } finally {
      connection.release();
    }
  }

  override async updateDraft(report: ShiftReport, input: DraftInput) {
    const sales = calculateSalesLines(input.sales as never[], this.menus);
    const inventory = calculateSystemInventoryLines(input.inventory as never[], this.withCurrentOpening(report), this.inventoryItems);
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const locked = await this.lockReport(connection, report.id);
      if (!['DRAFT', 'REOPENED'].includes(String(locked.status))) throw conflict('Laporan sudah dikunci dan tidak dapat diubah.');

      await connection.execute('DELETE FROM sales_report_lines WHERE shift_report_id = ?', [report.id]);
      for (const line of sales) await this.insertSalesLine(connection, report.id, line);
      await connection.execute('DELETE FROM inventory_report_lines WHERE shift_report_id = ?', [report.id]);
      for (const line of inventory) await this.insertInventoryLine(connection, report.id, line);
      await connection.execute(
        'UPDATE shift_reports SET shift_note = ?, record_version = record_version + 1 WHERE id = ?',
        [input.shiftNote || null, report.id],
      );
      await this.insertAudit(connection, report.submittedBy, 'UPDATE_DRAFT', 'shift_report', report.id, null, {
        salesLineCount: sales.length, inventoryLineCount: inventory.length,
      });
      await connection.commit();
      await this.reload();
      return this.requireReport(report.id);
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  override async submit(report: ShiftReport, automatic = false) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const locked = await this.lockReport(connection, report.id);
      const fromStatus = String(locked.status);
      if (!['DRAFT', 'REOPENED'].includes(fromStatus)) throw conflict('Laporan sudah dikirim.');
      const actorId = automatic ? this.systemUserId : report.submittedBy;

      const inventory = this.withCurrentOpening(report);
      for (const [index, line] of inventory.entries()) {
        if (line.openingQty === report.inventory[index].openingQty) continue;
        await connection.execute(
          'UPDATE inventory_report_lines SET opening_qty = ?, actual_ending_qty = ? WHERE shift_report_id = ? AND inventory_item_id = ?',
          [line.openingQty, line.actualEndingQty, report.id, line.inventoryItemId],
        );
      }

      await connection.execute(
        `UPDATE shift_reports SET status = 'SUBMITTED', submitted_at = NOW(),
           record_version = record_version + 1 WHERE id = ?`,
        [report.id],
      );
      await connection.execute(
        `INSERT INTO report_status_history (shift_report_id, from_status, to_status, changed_by, reason)
         VALUES (?, ?, 'SUBMITTED', ?, ?)`,
        [report.id, fromStatus, actorId, automatic ? 'Dikirim otomatis saat shift berakhir.' : 'Validasi final laporan selesai.'],
      );

      await connection.execute('DELETE FROM report_flags WHERE shift_report_id = ?', [report.id]);
      const flags = createOperationalFlags(inventory, () => 0, report.lateReason, automatic ? this.autoFlag(report) : undefined);
      for (const flag of flags) await this.insertFlag(connection, report.id, flag);
      if (automatic || fromStatus === 'REOPENED') await this.insertCorrections(connection, this.stockCorrections(report, inventory, 'OUT'), actorId);

      await connection.execute(
        `UPDATE shift_reports SET status = 'RECORDED', recorded_at = COALESCE(recorded_at, NOW()), record_version = record_version + 1 WHERE id = ?`,
        [report.id],
      );
      await connection.execute(
        `INSERT INTO report_status_history (shift_report_id, from_status, to_status, changed_by, reason)
         VALUES (?, 'SUBMITTED', 'RECORDED', ?, 'Laporan valid direkam otomatis tanpa approval per shift.')`,
        [report.id, actorId],
      );
      if (fromStatus === 'REOPENED') {
        await connection.execute(
          'UPDATE report_reopens SET resubmitted_at = NOW() WHERE shift_report_id = ? AND resubmitted_at IS NULL',
          [report.id],
        );
      }
      await this.insertAudit(connection, actorId, automatic ? 'AUTO_SUBMIT' : 'SUBMIT', 'shift_report', report.id, { status: fromStatus }, { status: 'RECORDED', flagCount: flags.length });
      await connection.commit();
      await this.reload();
      return this.requireReport(report.id);
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  override async assignReport(actorId: number, reportId: number, assigneeId: number, reason: string) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const locked = await this.lockReport(connection, reportId);
      const previousId = num(locked.submitted_by);
      this.assertAssignable(str(locked.status), previousId, assigneeId);
      await connection.execute('UPDATE shift_reports SET submitted_by = ?, record_version = record_version + 1 WHERE id = ?', [assigneeId, reportId]);
      await this.insertAudit(connection, actorId, 'ASSIGN', 'shift_report', reportId, this.ownerSnapshot(previousId), { ...this.ownerSnapshot(assigneeId), reason });
      await connection.commit();
      await this.reload();
      return this.requireReport(reportId);
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally { connection.release(); }
  }

  override async resetPassword(actorId: number, userId: number, temporaryPassword: string) {
    const user = this.users.find((candidate) => candidate.id === userId);
    if (!user) throw notFound('Akun tidak ditemukan.');
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute('UPDATE users SET password_hash = ?, must_change_password = TRUE WHERE id = ?', [passwordHash, userId]);
      await this.insertAudit(connection, actorId, 'RESET_PASSWORD', 'user', userId, null, { email: user.email, mustChangePassword: true });
      await connection.commit();
      await this.reload();
      return this.users.find((candidate) => candidate.id === userId)!;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally { connection.release(); }
  }

  override async saveBeverageSales(actorId: number, input: BeverageSalesInput) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const before = await this.lockBeverageSales(connection, input.month);
      await connection.execute(
        `INSERT INTO beverage_monthly_sales (sales_month, qty_sold, note, recorded_by) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE qty_sold = VALUES(qty_sold), note = VALUES(note), recorded_by = VALUES(recorded_by)`,
        [input.month, input.qtySold, input.note || null, actorId],
      );
      await this.insertAudit(connection, actorId, before ? 'UPDATE' : 'CREATE', 'beverage_sales', beverageSalesEntityId(input.month), before, input);
      await connection.commit();
      await this.reload();
      return { entry: this.beverageSales.find((entry) => entry.month === input.month)!, created: !before };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally { connection.release(); }
  }

  override async deleteBeverageSales(actorId: number, month: string) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const before = await this.lockBeverageSales(connection, month);
      if (!before) throw notFound('Data penjualan minuman bulan ini tidak ditemukan.');
      await connection.execute('DELETE FROM beverage_monthly_sales WHERE sales_month = ?', [month]);
      await this.insertAudit(connection, actorId, 'DELETE', 'beverage_sales', beverageSalesEntityId(month), before, null);
      await connection.commit();
      await this.reload();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally { connection.release(); }
  }

  private async lockBeverageSales(connection: PoolConnection, month: string) {
    const [rows] = await connection.query<Row[]>('SELECT qty_sold, note FROM beverage_monthly_sales WHERE sales_month = ? FOR UPDATE', [month]);
    return rows[0] ? { month, qtySold: num(rows[0].qty_sold), note: optional(rows[0].note) } : null;
  }

  override async saveUser(actorId: number, input: UserInput) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [roles] = await connection.query<Row[]>('SELECT id FROM roles WHERE code = ? LIMIT 1', [input.role]);
      if (!roles[0]) throw new Error(`Role ${input.role} tidak ditemukan.`);
      let userId = input.id;
      if (userId) {
        await connection.execute(
          'UPDATE users SET role_id = ?, full_name = ?, username = ?, email = ?, is_active = ? WHERE id = ?',
          [roles[0].id, input.fullName, input.email.toLowerCase(), input.email.toLowerCase(), input.isActive, userId],
        );
        if (input.password) {
          await connection.execute('UPDATE users SET password_hash = ?, must_change_password = TRUE WHERE id = ?', [await bcrypt.hash(input.password, 12), userId]);
        }
      } else {
        if (!input.password) throw validation('Password wajib untuk akun baru.');
        const [result] = await connection.execute<ResultSetHeader>(
          `INSERT INTO users (role_id, full_name, username, email, password_hash, is_active, must_change_password)
           VALUES (?, ?, ?, ?, ?, ?, TRUE)`,
          [roles[0].id, input.fullName, input.email.toLowerCase(), input.email.toLowerCase(), await bcrypt.hash(input.password, 12), input.isActive],
        );
        userId = result.insertId;
      }
      await this.insertAudit(connection, actorId, input.id ? 'UPDATE' : 'CREATE', 'user', userId!, null, { fullName: input.fullName, email: input.email, role: input.role, isActive: input.isActive });
      await connection.commit();
      await this.reload();
      return this.users.find((user) => user.id === userId)!;
    } catch (error) {
      await connection.rollback();
      if (isDuplicateKey(error)) throw conflict('Email sudah digunakan akun lain.');
      throw error;
    } finally { connection.release(); }
  }

  override async saveMenu(actorId: number, input: MenuInput) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      let menuId = input.id;
      if (menuId) {
        await connection.execute(
          `UPDATE menu_items SET code = ?, name = ?, category = ?, current_price = ?, commission_per_unit = ?, is_active = ? WHERE id = ?`,
          [input.code, input.name, input.category, input.price, input.commissionPerUnit, input.isActive, menuId],
        );
      } else {
        const [result] = await connection.execute<ResultSetHeader>(
          `INSERT INTO menu_items (code, name, category, current_price, commission_per_unit, is_active) VALUES (?, ?, ?, ?, ?, ?)`,
          [input.code, input.name, input.category, input.price, input.commissionPerUnit, input.isActive],
        );
        menuId = result.insertId;
      }
      await this.insertAudit(connection, actorId, input.id ? 'UPDATE' : 'CREATE', 'menu_item', menuId!, null, input);
      await connection.commit();
      await this.reload();
      return this.menus.find((menu) => menu.id === menuId)!;
    } catch (error) {
      await connection.rollback();
      if (isDuplicateKey(error)) throw conflict('Kode menu sudah digunakan.');
      throw error;
    } finally { connection.release(); }
  }

  override async saveInventoryItem(actorId: number, input: InventoryItemInput) {
    assertQuantityMatchesUnit(input.minimumStock, input.unit, 'Stok minimum');
    assertQuantityMatchesUnit(input.varianceTolerance, input.unit, 'Toleransi selisih');
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      let itemId = input.id;
      if (itemId) {
        await connection.execute(
          `UPDATE inventory_items SET code = ?, name = ?, category = ?, unit = ?, minimum_stock = ?, variance_tolerance = ?, is_active = ? WHERE id = ?`,
          [input.code, input.name, input.category, input.unit, input.minimumStock, input.varianceTolerance, input.isActive, itemId],
        );
      } else {
        const [result] = await connection.execute<ResultSetHeader>(
          `INSERT INTO inventory_items (code, name, category, unit, minimum_stock, variance_tolerance, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [input.code, input.name, input.category, input.unit, input.minimumStock, input.varianceTolerance, input.isActive],
        );
        itemId = result.insertId;
      }
      await this.insertAudit(connection, actorId, input.id ? 'UPDATE' : 'CREATE', 'inventory_item', itemId!, null, input);
      await connection.commit();
      await this.reload();
      return this.inventoryItems.find((item) => item.id === itemId)!;
    } catch (error) {
      await connection.rollback();
      if (isDuplicateKey(error)) throw conflict('Kode inventory sudah digunakan.');
      throw error;
    } finally { connection.release(); }
  }

  override async saveShift(actorId: number, input: ShiftInput) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(
        `UPDATE shifts SET name = ?, start_time = ?, end_time = ?, crosses_midnight = ? WHERE id = ?`,
        [input.name, input.startTime, input.endTime, input.crossesMidnight, input.id],
      );
      await this.insertAudit(connection, actorId, 'UPDATE', 'shift', input.id, null, input);
      await connection.commit();
      await this.reload();
      return this.shifts.find((shift) => shift.id === input.id)!;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally { connection.release(); }
  }

  override async reopenReport(actorId: number, reportId: number, reason: string) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const locked = await this.lockReport(connection, reportId);
      if (String(locked.status) !== 'RECORDED') throw conflict('Hanya laporan RECORDED yang dapat dibuka kembali.');
      const report = this.requireReport(reportId);
      await this.insertCorrections(connection, this.stockCorrections(report, report.inventory, 'IN'), actorId);
      await connection.execute(`UPDATE shift_reports SET status = 'REOPENED', record_version = record_version + 1 WHERE id = ?`, [reportId]);
      await connection.execute(`INSERT INTO report_reopens (shift_report_id, reopened_by, reason) VALUES (?, ?, ?)`, [reportId, actorId, reason]);
      await connection.execute(
        `INSERT INTO report_status_history (shift_report_id, from_status, to_status, changed_by, reason)
         VALUES (?, 'RECORDED', 'REOPENED', ?, ?)`,
        [reportId, actorId, reason],
      );
      await this.insertAudit(connection, actorId, 'REOPEN', 'shift_report', reportId, { status: 'RECORDED' }, { status: 'REOPENED', reason });
      await connection.commit();
      await this.reload();
      return this.requireReport(reportId);
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally { connection.release(); }
  }

  override async cancelReport(actorId: number, reportId: number, reason: string) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const locked = await this.lockReport(connection, reportId);
      if (String(locked.status) !== 'DRAFT') throw conflict('Hanya draft yang dapat dibatalkan.');
      await connection.execute(
        `UPDATE shift_reports SET status = 'CANCELLED', cancellation_reason = ?, record_version = record_version + 1 WHERE id = ?`,
        [reason, reportId],
      );
      await connection.execute(
        `INSERT INTO report_status_history (shift_report_id, from_status, to_status, changed_by, reason)
         VALUES (?, 'DRAFT', 'CANCELLED', ?, ?)`,
        [reportId, actorId, reason],
      );
      await this.insertAudit(connection, actorId, 'CANCEL', 'shift_report', reportId, { status: 'DRAFT' }, { status: 'CANCELLED', reason });
      await connection.commit();
      await this.reload();
      return this.requireReport(reportId);
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  override async changePassword(userId: number, currentPassword: string, newPassword: string) {
    const user = this.users.find((candidate) => candidate.id === userId);
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) throw validation('Password sementara tidak sesuai.');
    await this.pool.execute('UPDATE users SET password_hash = ?, must_change_password = FALSE WHERE id = ?', [await bcrypt.hash(newPassword, 12), userId]);
    await this.reload();
    return this.users.find((candidate) => candidate.id === userId)!;
  }

  override async listAuditLogs(limit = 100): Promise<AuditLog[]> {
    const safeLimit = Math.max(1, Math.min(500, Math.trunc(limit)));
    const [rows] = await this.pool.query<Row[]>(
      `SELECT al.id, al.actor_user_id, u.full_name AS actor_name, al.action, al.entity_type,
              al.entity_id, al.old_values, al.new_values, al.created_at
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.actor_user_id
       ORDER BY al.created_at DESC, al.id DESC
       LIMIT ?`, [safeLimit],
    );
    return rows.map((row) => ({
      id: num(row.id), actorUserId: row.actor_user_id == null ? undefined : num(row.actor_user_id),
      actorName: optional(row.actor_name), action: str(row.action), entityType: str(row.entity_type),
      entityId: row.entity_id == null ? undefined : num(row.entity_id), oldValues: parseJson(row.old_values),
      newValues: parseJson(row.new_values), createdAt: str(row.created_at),
    }));
  }

  override async recordPurchase(actorId: number, input: PurchaseInput) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const sequence = this.purchases.length + 1;
      const purchaseNo = `PO-${input.purchaseDate.replaceAll('-', '')}-${String(sequence).padStart(4, '0')}`;
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO purchases (purchase_no, purchase_date, supplier_name, status, note, recorded_by, confirmed_at)
         VALUES (?, ?, ?, 'CONFIRMED', ?, ?, NOW())`,
        [purchaseNo, input.purchaseDate, input.supplierName || null, input.note || null, actorId],
      );
      for (const line of input.lines.filter((candidate) => candidate.quantity > 0)) {
        const item = this.inventoryItems.find((candidate) => candidate.id === line.inventoryItemId && candidate.isActive);
        if (!item) throw validation('Barang inventory tidak ditemukan atau nonaktif.');
        assertQuantityMatchesUnit(line.quantity, item.unit, `Qty pembelian ${item.name}`);
        const [lineResult] = await connection.execute<ResultSetHeader>(
          `INSERT INTO purchase_lines (purchase_id, inventory_item_id, item_name_snapshot, unit_snapshot, quantity, unit_cost)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [result.insertId, item.id, item.name, item.unit, line.quantity, line.unitCost],
        );
        await connection.execute(
          `INSERT INTO stock_movements (inventory_item_id, movement_type, quantity_delta, purchase_line_id, note, recorded_by)
           VALUES (?, 'PURCHASE_IN', ?, ?, ?, ?)`,
          [item.id, line.quantity, lineResult.insertId, `Pembelian ${purchaseNo}`, actorId],
        );
      }
      await this.insertAudit(connection, actorId, 'CONFIRM', 'purchase', result.insertId, null, { purchaseNo, lineCount: input.lines.length });
      await connection.commit(); await this.reload();
      return this.purchases.find((purchase) => purchase.id === result.insertId)!;
    } catch (error) { await connection.rollback(); throw error; } finally { connection.release(); }
  }

  override async recordAdjustment(actorId: number, input: AdjustmentInput) {
    const item = this.inventoryItems.find((candidate) => candidate.id === input.inventoryItemId && candidate.isActive);
    if (!item) throw validation('Barang inventory tidak ditemukan atau nonaktif.');
    assertQuantityMatchesUnit(input.quantityDelta, item.unit, `Qty penyesuaian ${item.name}`);
    const before = this.currentInventoryPositions().find((position) => position.inventoryItemId === item.id)!.quantity;
    if (before + input.quantityDelta < 0) throw validation('Adjustment membuat stok menjadi negatif.');
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const sequence = this.stockAdjustments.length + 1;
      const adjustmentNo = `ADJ-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${String(sequence).padStart(4, '0')}`;
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO stock_adjustments (adjustment_no, inventory_item_id, quantity_before, quantity_delta, reason, adjusted_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [adjustmentNo, item.id, before, input.quantityDelta, input.reason, actorId],
      );
      await connection.execute(
        `INSERT INTO stock_movements (inventory_item_id, movement_type, quantity_delta, stock_adjustment_id, note, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [item.id, input.quantityDelta > 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT', input.quantityDelta, result.insertId, input.reason, actorId],
      );
      await this.insertAudit(connection, actorId, 'POST', 'stock_adjustment', result.insertId, null, { adjustmentNo, ...input });
      await connection.commit(); await this.reload();
      return this.stockAdjustments.find((adjustment) => adjustment.id === result.insertId)!;
    } catch (error) { await connection.rollback(); throw error; } finally { connection.release(); }
  }

  override async reverseAdjustment(actorId: number, adjustmentId: number, reason: string) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query<Row[]>('SELECT * FROM stock_adjustments WHERE id = ? FOR UPDATE', [adjustmentId]);
      const adjustment = rows[0];
      if (!adjustment) throw Object.assign(new Error('Adjustment tidak ditemukan.'), { status: 404 });
      if (str(adjustment.status) !== 'POSTED') throw conflict('Adjustment sudah pernah dibalik.');
      await connection.execute(
        `UPDATE stock_adjustments SET status = 'REVERSED', reversed_by = ?, reversed_at = NOW(), reversal_reason = ? WHERE id = ?`,
        [actorId, reason, adjustmentId],
      );
      await connection.execute(
        `INSERT INTO stock_movements (inventory_item_id, movement_type, quantity_delta, stock_adjustment_id, note, recorded_by)
         VALUES (?, 'REVERSAL', ?, ?, ?, ?)`,
        [adjustment.inventory_item_id, -num(adjustment.quantity_delta), adjustmentId, reason, actorId],
      );
      await this.insertAudit(connection, actorId, 'REVERSE', 'stock_adjustment', adjustmentId, { status: 'POSTED' }, { status: 'REVERSED', reason });
      await connection.commit(); await this.reload();
      return this.stockAdjustments.find((candidate) => candidate.id === adjustmentId)!;
    } catch (error) { await connection.rollback(); throw error; } finally { connection.release(); }
  }

  private async reload() {
    const [[users], [shifts], [menus], [items], [reports], [sales], [inventory], [flags], [purchases], [purchaseLines], [adjustments], [movements], [beverageSales]] = await Promise.all([
      this.pool.query<Row[]>(`SELECT u.id, u.full_name, u.email, u.password_hash, u.is_active, u.must_change_password, r.code AS role FROM users u JOIN roles r ON r.id = u.role_id`),
      this.pool.query<Row[]>(`SELECT id, code, name, TIME_FORMAT(start_time, '%H:%i') AS start_time, TIME_FORMAT(end_time, '%H:%i') AS end_time, crosses_midnight, is_active FROM shifts ORDER BY display_order`),
      this.pool.query<Row[]>(`SELECT id, code, name, category, current_price, commission_per_unit, is_active FROM menu_items ORDER BY name`),
      this.pool.query<Row[]>(`SELECT id, code, name, category, unit, minimum_stock, variance_tolerance, is_active FROM inventory_items ORDER BY name`),
      this.pool.query<Row[]>(`SELECT * FROM shift_reports ORDER BY operational_date, shift_id`),
      this.pool.query<Row[]>(`SELECT * FROM sales_report_lines ORDER BY id`),
      this.pool.query<Row[]>(`SELECT * FROM inventory_report_lines ORDER BY id`),
      this.pool.query<Row[]>(`SELECT * FROM report_flags ORDER BY id`),
      this.pool.query<Row[]>(`SELECT * FROM purchases ORDER BY id`),
      this.pool.query<Row[]>(`SELECT * FROM purchase_lines ORDER BY id`),
      this.pool.query<Row[]>(`SELECT sa.*, ii.name AS item_name, ii.unit FROM stock_adjustments sa JOIN inventory_items ii ON ii.id = sa.inventory_item_id ORDER BY sa.id`),
      this.pool.query<Row[]>(`SELECT sm.*, ii.name AS item_name, ii.unit FROM stock_movements sm JOIN inventory_items ii ON ii.id = sm.inventory_item_id ORDER BY sm.id`),
      this.pool.query<Row[]>(`SELECT sales_month, qty_sold, note, recorded_by, updated_at FROM beverage_monthly_sales ORDER BY sales_month`),
    ]);

    this.beverageSales = beverageSales.map((row) => ({
      month: str(row.sales_month), qtySold: num(row.qty_sold), note: optional(row.note),
      recordedBy: num(row.recorded_by), updatedAt: str(row.updated_at),
    }));

    this.users = users.map((row) => ({
      id: num(row.id), fullName: str(row.full_name), email: str(row.email), passwordHash: str(row.password_hash),
      role: str(row.role) as Role, isActive: bool(row.is_active), mustChangePassword: bool(row.must_change_password),
    }));
    this.shifts = shifts.map((row) => ({
      id: num(row.id), code: str(row.code), name: str(row.name), startTime: str(row.start_time), endTime: str(row.end_time),
      crossesMidnight: bool(row.crosses_midnight),
      isActive: bool(row.is_active),
    }));
    this.menus = menus.map((row) => ({
      id: num(row.id), code: str(row.code), name: str(row.name), category: str(row.category), price: num(row.current_price),
      commissionPerUnit: num(row.commission_per_unit), isActive: bool(row.is_active),
    }));
    this.inventoryItems = items.map((row) => ({
      id: num(row.id), code: str(row.code), name: str(row.name), category: str(row.category), unit: str(row.unit),
      minimumStock: num(row.minimum_stock), varianceTolerance: num(row.variance_tolerance), isActive: bool(row.is_active),
    }));

    this.reports = reports.map((row) => ({
      id: num(row.id), reportNo: str(row.report_no), operationalDate: str(row.operational_date), shiftId: num(row.shift_id),
      submittedBy: num(row.submitted_by), status: str(row.status) as ShiftReport['status'], shiftNote: optional(row.shift_note), lateReason: optional(row.late_reason),
      sales: sales.filter((line) => num(line.shift_report_id) === num(row.id)).map(mapSales),
      inventory: inventory.filter((line) => num(line.shift_report_id) === num(row.id)).map(mapInventory),
      flags: flags.filter((flag) => num(flag.shift_report_id) === num(row.id)).map(mapFlag),
      totalSalesAmount: num(row.total_sales_amount), totalCommissionAmount: num(row.total_commission_amount),
      submittedAt: optional(row.submitted_at), recordedAt: optional(row.recorded_at),
      createdAt: str(row.created_at), updatedAt: str(row.updated_at),
    }));
    this.purchases = purchases.map((row) => ({
      id: num(row.id), purchaseNo: str(row.purchase_no), purchaseDate: str(row.purchase_date), supplierName: optional(row.supplier_name),
      status: str(row.status) as Purchase['status'], totalAmount: num(row.total_amount), note: optional(row.note), recordedBy: num(row.recorded_by),
      confirmedAt: optional(row.confirmed_at), createdAt: str(row.created_at),
      lines: purchaseLines.filter((line) => num(line.purchase_id) === num(row.id)).map((line) => ({ inventoryItemId: num(line.inventory_item_id), itemNameSnapshot: str(line.item_name_snapshot), unitSnapshot: str(line.unit_snapshot), quantity: num(line.quantity), unitCost: num(line.unit_cost), lineTotal: num(line.line_total) })),
    }));
    this.stockAdjustments = adjustments.map((row) => ({
      id: num(row.id), adjustmentNo: str(row.adjustment_no), inventoryItemId: num(row.inventory_item_id), itemName: str(row.item_name), unit: str(row.unit),
      quantityBefore: num(row.quantity_before), quantityDelta: num(row.quantity_delta), quantityAfter: num(row.quantity_after), reason: str(row.reason),
      status: str(row.status) as StockAdjustment['status'], adjustedBy: num(row.adjusted_by), adjustedAt: str(row.adjusted_at), reversedAt: optional(row.reversed_at), reversalReason: optional(row.reversal_reason),
    }));
    this.stockMovements = movements.map((row) => ({
      id: num(row.id), inventoryItemId: num(row.inventory_item_id), itemName: str(row.item_name), unit: str(row.unit),
      movementType: str(row.movement_type) as StockMovement['movementType'], quantityDelta: num(row.quantity_delta), note: optional(row.note), occurredAt: str(row.occurred_at), recordedBy: num(row.recorded_by),
    }));
  }

  private requireReport(id: number) {
    const report = this.reports.find((candidate) => candidate.id === id);
    if (!report) throw new Error('Laporan tidak ditemukan setelah sinkronisasi database.');
    return report;
  }

  private async lockReport(connection: PoolConnection, reportId: number) {
    const [rows] = await connection.query<Row[]>('SELECT id, status, submitted_by FROM shift_reports WHERE id = ? FOR UPDATE', [reportId]);
    if (!rows[0]) throw Object.assign(new Error('Laporan tidak ditemukan.'), { status: 404 });
    return rows[0];
  }

  private async insertSalesLine(connection: PoolConnection, reportId: number, line: SalesLine) {
    const menu = this.menus.find((item) => item.id === line.menuItemId);
    await connection.execute(
      `INSERT INTO sales_report_lines (
        shift_report_id, menu_item_id, menu_code_snapshot, menu_name_snapshot, category_snapshot,
        qty_sold, unit_price_snapshot, commission_snapshot, note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [reportId, line.menuItemId, line.menuCodeSnapshot, line.menuNameSnapshot, menu?.category || null,
        line.qtySold, line.unitPriceSnapshot, line.commissionSnapshot, line.note || null],
    );
  }

  private async insertInventoryLine(connection: PoolConnection, reportId: number, line: InventoryLine) {
    const item = this.inventoryItems.find((candidate) => candidate.id === line.inventoryItemId);
    await connection.execute(
      `INSERT INTO inventory_report_lines (
        shift_report_id, inventory_item_id, item_code_snapshot, item_name_snapshot, category_snapshot,
        unit_snapshot, opening_qty, incoming_qty, outgoing_qty, actual_ending_qty,
        minimum_stock_snapshot, variance_tolerance_snapshot, note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [reportId, line.inventoryItemId, line.itemCodeSnapshot, line.itemNameSnapshot, item?.category || null,
        line.unitSnapshot, line.openingQty, line.incomingQty, line.outgoingQty, line.actualEndingQty,
        line.minimumStockSnapshot, line.varianceToleranceSnapshot, line.note || null],
    );
  }

  private async insertCorrections(connection: PoolConnection, corrections: StockCorrection[], actorId: number) {
    for (const correction of corrections) {
      await connection.execute(
        `INSERT INTO stock_movements (inventory_item_id, movement_type, quantity_delta, note, recorded_by) VALUES (?, ?, ?, ?, ?)`,
        [correction.inventoryItemId, correction.movementType, correction.quantityDelta, correction.note ?? null, actorId],
      );
    }
  }

  private async insertFlag(connection: PoolConnection, reportId: number, flag: ReportFlag) {
    await connection.execute(
      `INSERT INTO report_flags (shift_report_id, flag_type, severity, message, is_resolved)
       VALUES (?, ?, ?, ?, FALSE)`,
      [reportId, flag.type === 'AUTO_SUBMITTED' ? AUTO_FLAG_DB : flag.type, flag.severity, flag.message],
    );
  }

  private async insertAudit(
    connection: PoolConnection, actorId: number, action: string, entityType: string, entityId: number,
    oldValues: object | null, newValues: object | null,
  ) {
    await connection.execute(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, old_values, new_values)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [actorId, action, entityType, entityId, oldValues ? JSON.stringify(oldValues) : null, newValues ? JSON.stringify(newValues) : null],
    );
  }
}

const mapSales = (row: Row): SalesLine => ({
  menuItemId: num(row.menu_item_id), menuCodeSnapshot: str(row.menu_code_snapshot), menuNameSnapshot: str(row.menu_name_snapshot),
  qtySold: num(row.qty_sold), unitPriceSnapshot: num(row.unit_price_snapshot), commissionSnapshot: num(row.commission_snapshot),
  lineSalesTotal: num(row.line_sales_total), lineCommissionTotal: num(row.line_commission_total), note: optional(row.note),
});

const mapInventory = (row: Row): InventoryLine => ({
  inventoryItemId: num(row.inventory_item_id), itemCodeSnapshot: str(row.item_code_snapshot), itemNameSnapshot: str(row.item_name_snapshot),
  unitSnapshot: str(row.unit_snapshot), openingQty: num(row.opening_qty), incomingQty: num(row.incoming_qty), outgoingQty: num(row.outgoing_qty),
  expectedEndingQty: num(row.expected_ending_qty), actualEndingQty: num(row.actual_ending_qty), varianceQty: num(row.variance_qty),
  minimumStockSnapshot: num(row.minimum_stock_snapshot), varianceToleranceSnapshot: num(row.variance_tolerance_snapshot), note: optional(row.note),
});

/** Penanda kirim otomatis memakai nilai ENUM yang sudah ada, jadi tabel report_flags tidak perlu diubah. */
const AUTO_FLAG_DB = 'OTHER';

const mapFlag = (row: Row): ReportFlag => ({
  id: num(row.id), type: (str(row.flag_type) === AUTO_FLAG_DB ? 'AUTO_SUBMITTED' : str(row.flag_type)) as ReportFlag['type'], severity: str(row.severity) as ReportFlag['severity'],
  message: str(row.message), isResolved: bool(row.is_resolved),
});

const num = (value: unknown) => Number(value ?? 0);
const str = (value: unknown) => String(value ?? '');
const bool = (value: unknown) => Boolean(Number(value));
const optional = (value: unknown) => value === null || value === undefined || value === '' ? undefined : String(value);
const parseJson = (value: unknown) => {
  if (value === null || value === undefined || value === '') return undefined;
  if (typeof value === 'object') return value;
  try { return JSON.parse(String(value)); } catch { return String(value); }
};
const conflict = (message: string) => Object.assign(new Error(message), { status: 409 });
const notFound = (message: string) => Object.assign(new Error(message), { status: 404 });
const validation = (message: string) => Object.assign(new Error(message), { status: 422 });
const hasCode = (error: unknown, code: string) => typeof error === 'object' && error !== null && 'code' in error && error.code === code;
const isDuplicateKey = (error: unknown) => hasCode(error, 'ER_DUP_ENTRY');
