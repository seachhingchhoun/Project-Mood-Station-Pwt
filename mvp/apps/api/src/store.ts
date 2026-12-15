import bcrypt from 'bcryptjs';
import { calculateInventoryLines, calculateSalesLines, calculateSystemInventoryLines, createOperationalFlags, roundQty, sumSales } from './calculations.js';
import { partnerClosingStock, partnerInventoryItems, partnerMenus } from './partnerData.js';
import { assertQuantityMatchesUnit } from './quantity.js';
import { addMonths } from './forecast.js';
import type { AuditLog, BeverageMonthlySales, InventoryItem, InventoryLine, MenuItem, Purchase, ReportFlag, Shift, ShiftReport, StockAdjustment, StockMovement, User } from './types.js';

export type UserInput = { id?: number; fullName: string; email: string; role: User['role']; isActive: boolean; password?: string };
export type MenuInput = { id?: number; code: string; name: string; category: string; price: number; commissionPerUnit: number; isActive: boolean };
export type InventoryItemInput = { id?: number; code: string; name: string; category: string; unit: string; minimumStock: number; varianceTolerance: number; isActive: boolean };
export type ShiftInput = { id: number; name: string; startTime: string; endTime: string; crossesMidnight: boolean };
export type PurchaseInput = { purchaseDate: string; supplierName?: string; note?: string; lines: Array<{ inventoryItemId: number; quantity: number; unitCost: number }> };
export type BeverageSalesInput = { month: string; qtySold: number; note?: string };
export type StockCorrection = Pick<StockMovement, 'inventoryItemId' | 'itemName' | 'unit' | 'movementType' | 'quantityDelta' | 'note'>;
export type AdjustmentInput = { inventoryItemId: number; quantityDelta: number; reason: string };

/** Akun tanpa login: pelaku kirim otomatis dan pemilik sementara laporan shift yang tidak diisi siapa pun. */
export const SYSTEM_EMAIL = 'sistem@moodstation.local';
export const SYSTEM_NAME = 'Sistem';

const now = new Date();
const isoNow = () => new Date().toISOString();

export const toJakartaDate = (date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date);

const dateOffset = (days: number) => {
  const date = new Date(now);
  date.setUTCDate(date.getUTCDate() + days);
  return toJakartaDate(date);
};

export class DemoStore {
  users: User[] = [
    {
      id: 1, fullName: 'Alya Pratama', email: 'staff@moodstation.local',
      passwordHash: bcrypt.hashSync('Staff123!', 10), role: 'STAFF', isActive: true, mustChangePassword: false,
    },
    {
      id: 2, fullName: 'Raka Wibowo', email: 'management@moodstation.local',
      passwordHash: bcrypt.hashSync('Manage123!', 10), role: 'MANAGEMENT', isActive: true, mustChangePassword: false,
    },
    { id: 3, fullName: SYSTEM_NAME, email: SYSTEM_EMAIL, passwordHash: '!', role: 'STAFF', isActive: false, mustChangePassword: false },
  ];

  /** Laporan kosong otomatis hanya dibuat untuk shift yang berakhir setelah waktu ini. */
  autoSubmitSince = new Date();

  get systemUserId() {
    return this.users.find((user) => user.email === SYSTEM_EMAIL)?.id ?? 0;
  }

  shifts: Shift[] = [
    { id: 1, code: 'FULL_PAGI', name: 'Full Time - Shift Pagi', startTime: '08:00', endTime: '17:00', crossesMidnight: false, isActive: true },
    { id: 2, code: 'FULL_MALAM', name: 'Full Time - Shift Malam', startTime: '16:00', endTime: '00:00', crossesMidnight: true, isActive: true },
    { id: 3, code: 'LIMITED_1', name: 'Limited Hour - Shift 1', startTime: '00:00', endTime: '04:00', crossesMidnight: false, isActive: true },
    { id: 4, code: 'LIMITED_2', name: 'Limited Hour - Shift 2', startTime: '04:00', endTime: '08:00', crossesMidnight: false, isActive: true },
  ];

  /** Jadwal yang berlaku sekarang; `shifts` juga memuat jadwal lama untuk laporan historis. */
  get activeShifts() {
    return this.shifts.filter((shift) => shift.isActive);
  }

  menus: MenuItem[] = partnerMenus.map((item) => ({ ...item }));

  inventoryItems: InventoryItem[] = partnerInventoryItems.map((item) => ({ ...item }));

  reports: ShiftReport[] = [];
  purchases: Purchase[] = [];
  stockAdjustments: StockAdjustment[] = [];
  stockMovements: StockMovement[] = [];
  auditLogs: AuditLog[] = [];
  beverageSales: BeverageMonthlySales[] = [];
  private reportSequence = 1;
  private flagSequence = 1;

  constructor(seedDemo = true) {
    if (seedDemo) {
      this.seedHistory();
      this.seedBeverageSales();
    }
  }

  nextFlagId = () => this.flagSequence++;

  async initialize() {}

  async close() {}

  async createDraft(userId: number, shiftId: number, operationalDate = toJakartaDate()) {
    const cancelled = this.reports.find((report) => report.shiftId === shiftId && report.operationalDate === operationalDate && report.status === 'CANCELLED');
    const report = this.createDraftSync(userId, shiftId, operationalDate);
    if (cancelled) {
      this.recordAudit(userId, 'REACTIVATE', 'shift_report', report.id, { status: 'CANCELLED' }, { status: 'DRAFT', operationalDate, shiftId });
      return report;
    }
    if (!this.auditLogs.some((entry) => entry.action === 'CREATE' && entry.entityType === 'shift_report' && entry.entityId === report.id)) {
      this.recordAudit(userId, 'CREATE', 'shift_report', report.id, undefined, { operationalDate, shiftId, status: report.status });
    }
    return report;
  }

  protected createDraftSync(userId: number, shiftId: number, operationalDate = toJakartaDate()) {
    const existing = this.reports.find((report) => report.shiftId === shiftId && report.operationalDate === operationalDate && report.status !== 'CANCELLED');
    if (existing) return existing;
    const cancelled = this.reports.find((report) => report.shiftId === shiftId && report.operationalDate === operationalDate && report.status === 'CANCELLED');
    if (cancelled) {
      const timestamp = isoNow();
      cancelled.submittedBy = userId;
      cancelled.status = 'DRAFT';
      cancelled.shiftNote = undefined;
      cancelled.lateReason = undefined;
      cancelled.sales = [];
      cancelled.inventory = this.inventoryItems.filter((item) => item.isActive).map((item) => {
        const openingQty = this.currentInventoryQuantity(item.id);
        return {
          inventoryItemId: item.id, itemCodeSnapshot: item.code, itemNameSnapshot: item.name,
          unitSnapshot: item.unit, openingQty, incomingQty: 0, outgoingQty: 0,
          expectedEndingQty: openingQty, actualEndingQty: openingQty, varianceQty: 0,
          minimumStockSnapshot: item.minimumStock, varianceToleranceSnapshot: item.varianceTolerance,
        };
      });
      cancelled.flags = [];
      cancelled.totalSalesAmount = 0;
      cancelled.totalCommissionAmount = 0;
      cancelled.submittedAt = undefined;
      cancelled.recordedAt = undefined;
      cancelled.updatedAt = timestamp;
      return cancelled;
    }
    const timestamp = isoNow();
    const report: ShiftReport = {
      id: this.reportSequence++,
      reportNo: `SR-${operationalDate.replaceAll('-', '')}-${String(shiftId).padStart(2, '0')}`,
      operationalDate,
      shiftId,
      submittedBy: userId,
      status: 'DRAFT',
      sales: [],
      inventory: this.inventoryItems.filter((item) => item.isActive).map((item) => {
        const openingQty = this.currentInventoryQuantity(item.id);
        return ({
        inventoryItemId: item.id,
        itemCodeSnapshot: item.code,
        itemNameSnapshot: item.name,
        unitSnapshot: item.unit,
        openingQty, incomingQty: 0, outgoingQty: 0,
        expectedEndingQty: openingQty, actualEndingQty: openingQty,
        varianceQty: 0, minimumStockSnapshot: item.minimumStock,
        varianceToleranceSnapshot: item.varianceTolerance,
      }); }),
      flags: [], totalSalesAmount: 0, totalCommissionAmount: 0,
      createdAt: timestamp, updatedAt: timestamp,
    };
    this.reports.push(report);
    return report;
  }

  async updateDraft(report: ShiftReport, input: { sales: unknown[]; inventory: unknown[]; shiftNote?: string }) {
    return this.updateDraftSync(report, input);
  }

  /**
   * Shift dapat tumpang tindih (Pagi dan Malam pukul 16.00–17.00), jadi draft bisa dibuka sebelum shift
   * sebelumnya mengirim laporan. Stok awal draft selalu mengikuti stok sistem terbaru sampai laporan dikirim.
   */
  protected withCurrentOpening(report: ShiftReport): InventoryLine[] {
    if (report.status !== 'DRAFT') return report.inventory;
    return report.inventory.map((line) => {
      const openingQty = Math.max(0, this.currentInventoryQuantity(line.inventoryItemId));
      const expectedEndingQty = roundQty(openingQty + line.incomingQty - line.outgoingQty);
      const actualEndingQty = Math.max(0, expectedEndingQty);
      return { ...line, openingQty, expectedEndingQty, actualEndingQty, varianceQty: roundQty(actualEndingQty - expectedEndingQty) };
    });
  }

  protected updateDraftSync(report: ShiftReport, input: { sales: unknown[]; inventory: unknown[]; shiftNote?: string }) {
    const sales = calculateSalesLines(input.sales as never[], this.menus);
    const inventory = calculateSystemInventoryLines(input.inventory as never[], this.withCurrentOpening(report), this.inventoryItems);
    const totals = sumSales(sales);
    report.sales = sales;
    report.inventory = inventory;
    report.shiftNote = input.shiftNote;
    report.totalSalesAmount = totals.totalSales;
    report.totalCommissionAmount = totals.totalCommission;
    report.updatedAt = isoNow();
    this.recordAudit(report.submittedBy, 'UPDATE_DRAFT', 'shift_report', report.id, undefined, { salesLineCount: sales.length, inventoryLineCount: inventory.length });
    return report;
  }

  /** `automatic`: dikirim sistem saat shift berakhir, bukan oleh staff. */
  async submit(report: ShiftReport, automatic = false) {
    report.inventory = this.withCurrentOpening(report);
    return this.submitSync(report, automatic);
  }

  protected submitSync(report: ShiftReport, automatic = false) {
    const fromStatus = report.status;
    const actorId = automatic ? this.systemUserId : report.submittedBy;
    const corrections = automatic || fromStatus === 'REOPENED' ? this.stockCorrections(report, report.inventory, 'OUT') : [];
    report.status = 'SUBMITTED';
    report.submittedAt = isoNow();
    // Penanda otomatis hilang setelah laporan dikoreksi staff; penanda terlambat dari laporan lama tetap ada.
    report.flags = createOperationalFlags(report.inventory, this.nextFlagId, report.lateReason, automatic ? this.autoFlag(report) : undefined);
    report.status = 'RECORDED';
    // Waktu rekam pertama dipertahankan: pembelian setelahnya tetap dihitung di atas stok akhir laporan ini.
    report.recordedAt ??= isoNow();
    report.updatedAt = isoNow();
    this.pushCorrections(corrections, actorId);
    this.recordAudit(actorId, automatic ? 'AUTO_SUBMIT' : 'SUBMIT', 'shift_report', report.id, { status: fromStatus }, { status: 'RECORDED', flagCount: report.flags.length });
    return report;
  }

  protected autoFlag(report: ShiftReport): Pick<ReportFlag, 'severity' | 'message'> {
    return report.submittedBy === this.systemUserId
      ? { severity: 'CRITICAL', message: 'Tidak ada staff yang membuka laporan sampai shift berakhir, jadi laporan kosong terkirim otomatis. Buka kembali dan pilih staff untuk mengisinya.' }
      : { severity: 'WARNING', message: 'Terkirim otomatis saat shift berakhir karena staff belum mengirimnya. Periksa kelengkapannya dan buka kembali jika ada yang kurang.' };
  }

  private pushCorrections(corrections: StockCorrection[], actorId: number) {
    for (const correction of corrections) {
      this.stockMovements.push({ id: nextId(this.stockMovements), ...correction, occurredAt: isoNow(), recordedBy: actorId });
    }
  }

  /**
   * Bila shift yang lebih baru sudah tercatat, stok sistem mengikuti laporan shift baru itu, jadi perubahan pada
   * laporan lama harus lewat pergerakan stok. Saat laporan dibuka kembali, barang keluarnya dikembalikan (IN);
   * saat dikirim lagi, barang keluar yang sudah dikoreksi dikurangkan (OUT).
   */
  protected stockCorrections(report: ShiftReport, inventory: InventoryLine[], direction: 'IN' | 'OUT'): StockCorrection[] {
    const laterReports = this.reports.filter((candidate) => ['RECORDED', 'REOPENED'].includes(candidate.status) && this.reportOrder(candidate) > this.reportOrder(report));
    return inventory
      .map((line) => ({ ...line, used: roundQty(line.openingQty + line.incomingQty - line.actualEndingQty) }))
      .filter((line) => line.used > 0 && laterReports.some((later) => later.inventory.some((item) => item.inventoryItemId === line.inventoryItemId)))
      .map((line) => ({
        inventoryItemId: line.inventoryItemId, itemName: line.itemNameSnapshot, unit: line.unitSnapshot,
        movementType: direction === 'IN' ? 'ADJUSTMENT_IN' as const : 'ADJUSTMENT_OUT' as const,
        quantityDelta: direction === 'IN' ? line.used : -Math.min(line.used, Math.max(0, this.currentInventoryQuantity(line.inventoryItemId))),
        note: direction === 'IN' ? `Koreksi stok: ${report.reportNo} dibuka kembali` : `Stok keluar ${report.reportNo} setelah shift berikutnya tercatat`,
      }))
      .filter((correction) => correction.quantityDelta !== 0);
  }

  async assignReport(actorId: number, reportId: number, assigneeId: number, reason: string) {
    const report = this.reports.find((candidate) => candidate.id === reportId);
    if (!report) throw notFound('Laporan tidak ditemukan.');
    this.assertAssignable(report.status, report.submittedBy, assigneeId);
    const previousId = report.submittedBy;
    report.submittedBy = assigneeId;
    report.updatedAt = isoNow();
    this.recordAudit(actorId, 'ASSIGN', 'shift_report', report.id, this.ownerSnapshot(previousId), { ...this.ownerSnapshot(assigneeId), reason });
    return report;
  }

  assertAssignable(status: string, currentOwnerId: number, assigneeId: number) {
    if (!['DRAFT', 'REOPENED'].includes(status)) throw conflict('Penanggung jawab hanya dapat dialihkan pada laporan yang belum dikirim atau sedang diperbaiki.');
    const assignee = this.users.find((user) => user.id === assigneeId);
    if (!assignee || !assignee.isActive || assignee.role !== 'STAFF') throw validation('Penanggung jawab baru harus akun Staff yang aktif.');
    if (assigneeId === currentOwnerId) throw validation('Staff ini sudah menjadi penanggung jawab laporan.');
  }

  protected ownerSnapshot(userId: number) {
    return { submittedBy: userId, submittedByName: this.users.find((user) => user.id === userId)?.fullName };
  }

  async resetPassword(actorId: number, userId: number, temporaryPassword: string) {
    const user = this.users.find((candidate) => candidate.id === userId);
    if (!user) throw notFound('Akun tidak ditemukan.');
    user.passwordHash = await bcrypt.hash(temporaryPassword, 10);
    user.mustChangePassword = true;
    this.recordAudit(actorId, 'RESET_PASSWORD', 'user', userId, undefined, { email: user.email, mustChangePassword: true });
    return user;
  }

  async saveBeverageSales(actorId: number, input: BeverageSalesInput) {
    const existing = this.beverageSales.find((entry) => entry.month === input.month);
    const before = existing && { month: existing.month, qtySold: existing.qtySold, note: existing.note };
    const entry: BeverageMonthlySales = { ...input, recordedBy: actorId, updatedAt: isoNow() };
    if (existing) Object.assign(existing, { note: undefined }, entry);
    else this.beverageSales.push(entry);
    this.recordAudit(actorId, before ? 'UPDATE' : 'CREATE', 'beverage_sales', beverageSalesEntityId(input.month), before, input);
    return { entry, created: !before };
  }

  async deleteBeverageSales(actorId: number, month: string) {
    const existing = this.beverageSales.find((entry) => entry.month === month);
    if (!existing) throw notFound('Data penjualan minuman bulan ini tidak ditemukan.');
    this.beverageSales = this.beverageSales.filter((entry) => entry.month !== month);
    this.recordAudit(actorId, 'DELETE', 'beverage_sales', beverageSalesEntityId(month), { month, qtySold: existing.qtySold, note: existing.note });
  }

  async saveUser(_actorId: number, input: UserInput) {
    const duplicate = this.users.find((user) => user.email.toLowerCase() === input.email.toLowerCase() && user.id !== input.id);
    if (duplicate) throw conflict('Email sudah digunakan akun lain.');
    const existing = input.id ? this.users.find((user) => user.id === input.id) : undefined;
    if (input.id && !existing) throw notFound('Akun tidak ditemukan.');
    if (!existing && !input.password) throw validation('Password wajib untuk akun baru.');
    if (existing) {
      existing.fullName = input.fullName;
      existing.email = input.email.toLowerCase();
      existing.role = input.role;
      existing.isActive = input.isActive;
      if (input.password) existing.passwordHash = await bcrypt.hash(input.password, 10);
      if (input.password) existing.mustChangePassword = true;
      this.recordAudit(_actorId, 'UPDATE', 'user', existing.id, undefined, { fullName: existing.fullName, email: existing.email, role: existing.role, isActive: existing.isActive });
      return existing;
    }
    const user: User = {
      id: nextId(this.users), fullName: input.fullName, email: input.email.toLowerCase(), role: input.role,
      isActive: input.isActive, passwordHash: await bcrypt.hash(input.password!, 10), mustChangePassword: true,
    };
    this.users.push(user);
    this.recordAudit(_actorId, 'CREATE', 'user', user.id, undefined, { fullName: user.fullName, email: user.email, role: user.role, isActive: user.isActive });
    return user;
  }

  async saveMenu(_actorId: number, input: MenuInput) {
    const duplicate = this.menus.find((menu) => menu.code.toLowerCase() === input.code.toLowerCase() && menu.id !== input.id);
    if (duplicate) throw conflict('Kode menu sudah digunakan.');
    const existing = input.id ? this.menus.find((menu) => menu.id === input.id) : undefined;
    if (input.id && !existing) throw notFound('Menu tidak ditemukan.');
    if (existing) { Object.assign(existing, input); this.recordAudit(_actorId, 'UPDATE', 'menu_item', existing.id, undefined, input); return existing; }
    const menu: MenuItem = { ...input, id: nextId(this.menus) };
    this.menus.push(menu);
    this.recordAudit(_actorId, 'CREATE', 'menu_item', menu.id, undefined, input);
    return menu;
  }

  async saveInventoryItem(_actorId: number, input: InventoryItemInput) {
    assertQuantityMatchesUnit(input.minimumStock, input.unit, 'Stok minimum');
    assertQuantityMatchesUnit(input.varianceTolerance, input.unit, 'Toleransi selisih');
    const duplicate = this.inventoryItems.find((item) => item.code.toLowerCase() === input.code.toLowerCase() && item.id !== input.id);
    if (duplicate) throw conflict('Kode inventory sudah digunakan.');
    const existing = input.id ? this.inventoryItems.find((item) => item.id === input.id) : undefined;
    if (input.id && !existing) throw notFound('Barang inventory tidak ditemukan.');
    if (existing) { Object.assign(existing, input); this.recordAudit(_actorId, 'UPDATE', 'inventory_item', existing.id, undefined, input); return existing; }
    const item: InventoryItem = { ...input, id: nextId(this.inventoryItems) };
    this.inventoryItems.push(item);
    this.recordAudit(_actorId, 'CREATE', 'inventory_item', item.id, undefined, input);
    return item;
  }

  async saveShift(_actorId: number, input: ShiftInput) {
    const shift = this.shifts.find((candidate) => candidate.id === input.id);
    if (!shift) throw notFound('Shift tidak ditemukan.');
    Object.assign(shift, input);
    this.recordAudit(_actorId, 'UPDATE', 'shift', shift.id, undefined, input);
    return shift;
  }

  async reopenReport(actorId: number, reportId: number, reason: string) {
    const report = this.reports.find((candidate) => candidate.id === reportId);
    if (!report) throw notFound('Laporan tidak ditemukan.');
    if (report.status !== 'RECORDED') throw conflict('Hanya laporan RECORDED yang dapat dibuka kembali.');
    this.pushCorrections(this.stockCorrections(report, report.inventory, 'IN'), actorId);
    report.status = 'REOPENED';
    report.updatedAt = isoNow();
    this.recordAudit(actorId, 'REOPEN', 'shift_report', report.id, { status: 'RECORDED' }, { status: 'REOPENED', reason });
    return report;
  }

  async cancelReport(actorId: number, reportId: number, reason: string) {
    const report = this.reports.find((candidate) => candidate.id === reportId);
    if (!report) throw notFound('Laporan tidak ditemukan.');
    if (report.status !== 'DRAFT') throw conflict('Hanya draft yang dapat dibatalkan.');
    report.status = 'CANCELLED';
    report.updatedAt = isoNow();
    this.recordAudit(actorId, 'CANCEL', 'shift_report', report.id, { status: 'DRAFT' }, { status: 'CANCELLED', reason });
    return report;
  }

  async changePassword(userId: number, currentPassword: string, newPassword: string) {
    const user = this.users.find((candidate) => candidate.id === userId);
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) throw validation('Password sementara tidak sesuai.');
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.mustChangePassword = false;
    this.recordAudit(userId, 'CHANGE_PASSWORD', 'user', userId, undefined, { mustChangePassword: false });
    return user;
  }

  currentInventoryPositions() {
    return this.inventoryItems.filter((item) => item.isActive).map((item) => {
      const quantity = this.currentInventoryQuantity(item.id);
      return { inventoryItemId: item.id, itemName: item.name, unit: item.unit, quantity, minimumStock: item.minimumStock };
    });
  }

  protected currentInventoryQuantity(inventoryItemId: number) {
      const checkpoint = this.latestInventoryCheckpoint(inventoryItemId);
      const item = this.inventoryItems.find((candidate) => candidate.id === inventoryItemId);
      const base = checkpoint?.actualEndingQty ?? (item ? partnerClosingStock.get(item.code) : undefined) ?? 0;
      const checkpointTime = checkpoint?.recordedAt ? new Date(checkpoint.recordedAt).getTime() : Number.NEGATIVE_INFINITY;
      const movementTotal = this.stockMovements.filter((movement) => movement.inventoryItemId === inventoryItemId)
        .filter((movement) => new Date(movement.occurredAt).getTime() > checkpointTime)
        .reduce((sum, movement) => sum + movement.quantityDelta, 0);
      return roundQty(base + movementTotal);
  }

  private latestInventoryCheckpoint(inventoryItemId: number) {
    for (const report of [...this.reports]
      .filter((candidate) => candidate.status === 'RECORDED')
      .sort((a, b) => this.reportOrder(b).localeCompare(this.reportOrder(a)))) {
      const line = report.inventory.find((candidate) => candidate.inventoryItemId === inventoryItemId);
      if (line) return { actualEndingQty: line.actualEndingQty, recordedAt: report.recordedAt || report.updatedAt };
    }
    return undefined;
  }

  async recordPurchase(actorId: number, input: PurchaseInput) {
    const id = nextId(this.purchases);
    const timestamp = isoNow();
    const lines = input.lines.filter((line) => line.quantity > 0).map((line) => {
      const item = this.inventoryItems.find((candidate) => candidate.id === line.inventoryItemId && candidate.isActive);
      if (!item) throw validation('Barang inventory tidak ditemukan atau nonaktif.');
      assertQuantityMatchesUnit(line.quantity, item.unit, `Qty pembelian ${item.name}`);
      return { inventoryItemId: item.id, itemNameSnapshot: item.name, unitSnapshot: item.unit, quantity: line.quantity, unitCost: line.unitCost, lineTotal: Math.round(line.quantity * line.unitCost * 100) / 100 };
    });
    if (!lines.length) throw validation('Minimal satu barang pembelian wajib diisi.');
    const purchase: Purchase = {
      id, purchaseNo: `PO-${input.purchaseDate.replaceAll('-', '')}-${String(id).padStart(4, '0')}`,
      purchaseDate: input.purchaseDate, supplierName: input.supplierName, note: input.note,
      status: 'CONFIRMED', totalAmount: lines.reduce((sum, line) => sum + line.lineTotal, 0),
      recordedBy: actorId, confirmedAt: timestamp, createdAt: timestamp, lines,
    };
    this.purchases.push(purchase);
    for (const line of lines) {
      this.stockMovements.push({ id: nextId(this.stockMovements), inventoryItemId: line.inventoryItemId, itemName: line.itemNameSnapshot, unit: line.unitSnapshot, movementType: 'PURCHASE_IN', quantityDelta: line.quantity, note: `Pembelian ${purchase.purchaseNo}`, occurredAt: timestamp, recordedBy: actorId });
    }
    this.recordAudit(actorId, 'CONFIRM', 'purchase', purchase.id, undefined, { purchaseNo: purchase.purchaseNo, lineCount: lines.length, totalAmount: purchase.totalAmount });
    return purchase;
  }

  async recordAdjustment(actorId: number, input: AdjustmentInput) {
    const item = this.inventoryItems.find((candidate) => candidate.id === input.inventoryItemId && candidate.isActive);
    if (!item) throw validation('Barang inventory tidak ditemukan atau nonaktif.');
    assertQuantityMatchesUnit(input.quantityDelta, item.unit, `Qty penyesuaian ${item.name}`);
    const before = this.currentInventoryPositions().find((position) => position.inventoryItemId === item.id)!.quantity;
    if (before + input.quantityDelta < 0) throw validation('Adjustment membuat stok menjadi negatif.');
    const id = nextId(this.stockAdjustments);
    const timestamp = isoNow();
    const adjustment: StockAdjustment = {
      id, adjustmentNo: `ADJ-${toJakartaDate().replaceAll('-', '')}-${String(id).padStart(4, '0')}`,
      inventoryItemId: item.id, itemName: item.name, unit: item.unit, quantityBefore: before,
      quantityDelta: input.quantityDelta, quantityAfter: roundQty(before + input.quantityDelta), reason: input.reason,
      status: 'POSTED', adjustedBy: actorId, adjustedAt: timestamp,
    };
    this.stockAdjustments.push(adjustment);
    this.stockMovements.push({ id: nextId(this.stockMovements), inventoryItemId: item.id, itemName: item.name, unit: item.unit, movementType: input.quantityDelta > 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT', quantityDelta: input.quantityDelta, note: input.reason, occurredAt: timestamp, recordedBy: actorId });
    this.recordAudit(actorId, 'POST', 'stock_adjustment', adjustment.id, undefined, { adjustmentNo: adjustment.adjustmentNo, quantityDelta: input.quantityDelta, reason: input.reason });
    return adjustment;
  }

  async reverseAdjustment(actorId: number, adjustmentId: number, reason: string) {
    const adjustment = this.stockAdjustments.find((candidate) => candidate.id === adjustmentId);
    if (!adjustment) throw notFound('Adjustment tidak ditemukan.');
    if (adjustment.status !== 'POSTED') throw conflict('Adjustment sudah pernah dibalik.');
    const timestamp = isoNow();
    adjustment.status = 'REVERSED'; adjustment.reversedAt = timestamp; adjustment.reversalReason = reason;
    this.stockMovements.push({ id: nextId(this.stockMovements), inventoryItemId: adjustment.inventoryItemId, itemName: adjustment.itemName, unit: adjustment.unit, movementType: 'REVERSAL', quantityDelta: -adjustment.quantityDelta, note: reason, occurredAt: timestamp, recordedBy: actorId });
    this.recordAudit(actorId, 'REVERSE', 'stock_adjustment', adjustment.id, { status: 'POSTED' }, { status: 'REVERSED', reason });
    return adjustment;
  }

  async listAuditLogs(limit = 100) {
    return this.auditLogs.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
  }

  protected recordAudit(actorUserId: number | undefined, action: string, entityType: string, entityId?: number, oldValues?: unknown, newValues?: unknown) {
    this.auditLogs.push({
      id: nextId(this.auditLogs), actorUserId,
      actorName: this.users.find((user) => user.id === actorUserId)?.fullName,
      action, entityType, entityId, oldValues, newValues, createdAt: isoNow(),
    });
  }

  /** Urutan kronologis memakai jam mulai, karena ID shift tidak selalu mengikuti urutan jam. */
  reportOrder(report: ShiftReport) {
    return `${report.operationalDate}-${this.shifts.find((shift) => shift.id === report.shiftId)?.startTime ?? ''}-${report.shiftId}`;
  }

  latestActualStock(inventoryItemId: number) {
    const line = [...this.reports]
      .filter((report) => report.status === 'RECORDED')
      .sort((a, b) => this.reportOrder(b).localeCompare(this.reportOrder(a)))
      .flatMap((report) => report.inventory)
      .find((candidate) => candidate.inventoryItemId === inventoryItemId);
    const item = this.inventoryItems.find((candidate) => candidate.id === inventoryItemId);
    return line?.actualEndingQty ?? (item ? partnerClosingStock.get(item.code) : undefined) ?? 0;
  }

  /** 18 bulan data contoh (bukan data mitra): tren naik ringan dengan variasi musiman. */
  private seedBeverageSales() {
    const currentMonth = toJakartaDate().slice(0, 7);
    const variation = [0, 45, -30, 80, 20, -55, 35, 110, -20, 60, -75, 15, 95, -10, 50, -40, 70, 25];
    this.beverageSales = variation.map((offset, index) => ({
      month: addMonths(currentMonth, index - variation.length),
      qtySold: 1480 + index * 22 + offset * 2,
      note: 'Data contoh untuk demo',
      recordedBy: 2,
      updatedAt: isoNow(),
    }));
  }

  private seedHistory() {
    for (let day = -6; day <= 0; day += 1) {
      const date = dateOffset(day);
      // Urutan jam dalam satu hari: 00.00, 04.00, 08.00, 16.00.
      const shiftsToSeed = day === 0 ? [3, 4] : [3, 4, 1, 2];
      for (const shiftId of shiftsToSeed) {
        const report = this.createDraftSync(1, shiftId, date);
        const multiplier = 1 + ((day + 7) * 0.04) + (shiftId * 0.05);
        report.sales = calculateSalesLines([
          { menuItemId: 1, qtySold: Math.round(12 * multiplier) },
          { menuItemId: 2, qtySold: Math.round(8 * multiplier) },
          { menuItemId: 3, qtySold: Math.round(6 * multiplier) },
        ], this.menus);
        report.inventory = this.inventoryItems.map((item) => {
          const opening = this.latestActualStock(item.id);
          const incoming = shiftId === 1
            ? ({ 1: 42, 2: 42, 3: 8, 4: 2 }[item.id] ?? 0)
            : 0;
          const outgoing = item.id <= 2 ? 8 + shiftId : item.id === 3 ? 2 : shiftId <= 2 ? 1 : 0;
          const actual = roundQty(Math.max(0, opening + incoming - outgoing - (item.id === 2 && day === 0 && shiftId === 4 ? 3 : 0)));
          return calculateInventoryLines([{
            inventoryItemId: item.id, openingQty: opening, incomingQty: incoming,
            outgoingQty: outgoing, actualEndingQty: actual,
            note: item.id === 2 && day === 0 && shiftId === 4 ? 'Selisih saat hitung fisik.' : undefined,
          }], this.inventoryItems)[0];
        });
        const totals = sumSales(report.sales);
        report.totalSalesAmount = totals.totalSales;
        report.totalCommissionAmount = totals.totalCommission;
        this.submitSync(report);
      }
    }
    this.createDraftSync(1, 1, toJakartaDate());
  }
}

/** audit_logs.entity_id berupa angka, jadi bulan 2026-11 disimpan sebagai 202611. */
export const beverageSalesEntityId = (month: string) => Number(month.replace('-', ''));
const nextId = (items: Array<{ id: number }>) => Math.max(0, ...items.map((item) => item.id)) + 1;
const conflict = (message: string) => Object.assign(new Error(message), { status: 409 });
const notFound = (message: string) => Object.assign(new Error(message), { status: 404 });
const validation = (message: string) => Object.assign(new Error(message), { status: 422 });

