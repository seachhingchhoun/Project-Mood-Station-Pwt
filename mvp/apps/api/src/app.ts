import bcrypt from 'bcryptjs';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { authenticate, type AuthRequest, requirePasswordChanged, requireRole, signToken } from './auth.js';
import { sumSales } from './calculations.js';
import { buildBeverageForecast } from './forecast.js';
import { accessForReport, buildShiftAccess, findLateShifts, resolveRequestTime } from './shiftAccess.js';
import { store, toJakartaDate } from './dataStore.js';
import type { ShiftReport } from './types.js';

const loginSchema = z.object({ email: z.email(), password: z.string().min(8) });
const createReportSchema = z.object({ shiftId: z.number().int().positive(), operationalDate: z.iso.date().optional() });
const salesSchema = z.object({ menuItemId: z.number().int().positive(), qtySold: z.number().int().positive(), note: z.string().max(255).optional() });
const inventorySchema = z.object({
  inventoryItemId: z.number().int().positive(), outgoingQty: z.number().nonnegative().max(1_000_000),
}).strict();
const updateReportSchema = z.object({
  sales: z.array(salesSchema), inventory: z.array(inventorySchema), shiftNote: z.string().max(500).optional(),
});
const userMasterSchema = z.object({
  fullName: z.string().trim().min(2).max(120), email: z.email(), role: z.enum(['STAFF', 'MANAGEMENT']),
  isActive: z.boolean(), password: z.string().min(10).max(100).optional(),
});
const menuMasterSchema = z.object({
  code: z.string().trim().min(2).max(40), name: z.string().trim().min(2).max(140), category: z.string().trim().min(2).max(100),
  price: z.number().nonnegative(), commissionPerUnit: z.number().nonnegative(), isActive: z.boolean(),
});
const inventoryMasterSchema = z.object({
  code: z.string().trim().min(2).max(40), name: z.string().trim().min(2).max(140), category: z.string().trim().min(2).max(100),
  unit: z.string().trim().min(1).max(40), minimumStock: z.number().nonnegative(), varianceTolerance: z.number().nonnegative(), isActive: z.boolean(),
});
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Jam harus berformat HH:mm.');
const shiftMasterSchema = z.object({
  name: z.string().trim().min(2).max(80), startTime: timeSchema, endTime: timeSchema,
  crossesMidnight: z.boolean(), deadlineMinutes: z.number().int().min(0).max(1440),
});
const reopenSchema = z.object({ reason: z.string().trim().min(10).max(500) });
// Batas 400 karakter karena alasan ikut ditulis ke report_flags.message (VARCHAR 500).
const submitSchema = z.object({ lateReason: z.string().trim().min(10).max(400).optional() });
const assignSchema = z.object({ assigneeId: z.number().int().positive(), reason: z.string().trim().min(10).max(500) });
const monthSchema = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/, 'Bulan harus berformat YYYY-MM.');
const beverageSalesSchema = z.object({ qtySold: z.number().int().nonnegative().max(1_000_000), note: z.string().trim().max(255).optional() }).strict();
const alphaSchema = z.union([z.literal('auto'), z.string().regex(/^0\.\d+$/).transform(Number).pipe(z.number().min(0.1).max(0.9))]);
const cancelSchema = z.object({ reason: z.string().trim().min(10).max(500) });
const changePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(10).max(100) })
  .refine((value) => value.currentPassword !== value.newPassword, { message: 'Password baru harus berbeda.', path: ['newPassword'] });
const purchaseSchema = z.object({
  purchaseDate: z.iso.date(), supplierName: z.string().trim().max(160).optional(), note: z.string().trim().max(500).optional(),
  lines: z.array(z.object({ inventoryItemId: z.number().int().positive(), quantity: z.number().positive(), unitCost: z.number().nonnegative() })).min(1),
});
const adjustmentSchema = z.object({ inventoryItemId: z.number().int().positive(), quantityDelta: z.number().refine((value) => value !== 0), reason: z.string().trim().min(10).max(500) });
const reversalSchema = z.object({ reason: z.string().trim().min(10).max(500) });

export function createApp() {
  const app = express();
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: process.env.WEB_ORIGIN || 'http://127.0.0.1:5173'}));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_request, response) => response.json({ status: 'ok', mode: process.env.DB_MODE || 'memory', time: new Date().toISOString() }));

  app.post('/api/auth/login', async (request, response) => {
    const input = loginSchema.parse(request.body);
    const user = store.users.find((candidate) => candidate.email.toLowerCase() === input.email.toLowerCase());
    if (!user || !user.isActive || !(await bcrypt.compare(input.password, user.passwordHash))) {
      return response.status(401).json({ message: 'Email atau password tidak sesuai.' });
    }
    const publicUser = { id: user.id, fullName: user.fullName, email: user.email, role: user.role, mustChangePassword: user.mustChangePassword };
    return response.json({ token: signToken(publicUser), user: publicUser });
  });

  app.use('/api', authenticate);

  app.get('/api/auth/me', (request: AuthRequest, response) => response.json({ user: request.user }));

  app.post('/api/auth/change-password', async (request: AuthRequest, response) => {
    const input = changePasswordSchema.parse(request.body);
    const user = await store.changePassword(request.user!.id, input.currentPassword, input.newPassword);
    const publicUser = { id: user.id, fullName: user.fullName, email: user.email, role: user.role, mustChangePassword: user.mustChangePassword };
    response.json({ user: publicUser, token: signToken(publicUser), message: 'Password berhasil diganti.' });
  });

  app.use('/api', requirePasswordChanged);

  app.get('/api/bootstrap', (_request, response) => response.json({
    shifts: store.activeShifts, menus: store.menus.filter((item) => item.isActive),
    inventoryItems: store.inventoryItems.filter((item) => item.isActive),
  }));

  app.get('/api/master', requireRole('MANAGEMENT'), (_request, response) => response.json({
    users: store.users.map(publicMasterUser), shifts: store.activeShifts, menus: store.menus, inventoryItems: store.inventoryItems,
  }));

  app.get('/api/inventory-operations', requireRole('MANAGEMENT'), (_request, response) => response.json({
    positions: store.currentInventoryPositions(), purchases: store.purchases.slice().reverse(),
    adjustments: store.stockAdjustments.slice().reverse(), movements: store.stockMovements.slice().reverse(),
  }));

  app.post('/api/purchases', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const purchase = await store.recordPurchase(request.user!.id, purchaseSchema.parse(request.body));
    response.status(201).json({ purchase, message: 'Pembelian dikonfirmasi dan stok masuk tercatat.' });
  });

  app.post('/api/stock-adjustments', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const adjustment = await store.recordAdjustment(request.user!.id, adjustmentSchema.parse(request.body));
    response.status(201).json({ adjustment, message: 'Stock adjustment berhasil diposting.' });
  });

  app.post('/api/stock-adjustments/:id/reverse', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const { reason } = reversalSchema.parse(request.body);
    const adjustment = await store.reverseAdjustment(request.user!.id, Number(request.params.id), reason);
    response.json({ adjustment, message: 'Adjustment dibalik tanpa menghapus transaksi awal.' });
  });

  app.post('/api/master/users', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const input = userMasterSchema.parse(request.body);
    const temporaryPassword = input.password || generateTemporaryPassword();
    const user = await store.saveUser(request.user!.id, { ...input, password: temporaryPassword });
    response.status(201).json({ user: publicMasterUser(user), temporaryPassword, message: 'Akun berhasil dibuat. Password sementara hanya ditampilkan satu kali.' });
  });

  app.put('/api/master/users/:id', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const id = Number(request.params.id);
    const input = userMasterSchema.parse(request.body);
    if (id === request.user!.id && (!input.isActive || input.role !== 'MANAGEMENT')) {
      return response.status(422).json({ message: 'Akun Management yang sedang digunakan tidak boleh dinonaktifkan atau diubah rolenya.' });
    }
    const user = await store.saveUser(request.user!.id, { ...input, id });
    response.json({ user: publicMasterUser(user), message: 'Akun berhasil diperbarui.' });
  });

  app.post('/api/master/users/:id/reset-password', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const id = Number(request.params.id);
    if (id === request.user!.id) return response.status(422).json({ message: 'Password akun sendiri tidak dapat direset dari sini. Minta Management lain untuk meresetnya.' });
    const temporaryPassword = generateTemporaryPassword();
    const user = await store.resetPassword(request.user!.id, id, temporaryPassword);
    response.json({ user: publicMasterUser(user), temporaryPassword, message: 'Password berhasil direset. Password sementara hanya ditampilkan satu kali.' });
  });

  app.get('/api/beverage-forecast', requireRole('MANAGEMENT'), (request, response) => {
    const alpha = alphaSchema.parse(request.query.alpha ?? 'auto');
    const entries = [...store.beverageSales].sort((a, b) => b.month.localeCompare(a.month));
    response.json({ ...buildBeverageForecast(entries, alpha), entries, currentMonth: toJakartaDate(requestTime(request)).slice(0, 7) });
  });

  app.put('/api/beverage-sales/:month', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const month = monthSchema.parse(request.params.month);
    const input = beverageSalesSchema.parse(request.body);
    if (month > toJakartaDate(requestTime(request)).slice(0, 7)) return response.status(422).json({ message: 'Data penjualan untuk bulan mendatang belum dapat diisi.' });
    const { entry, created } = await store.saveBeverageSales(request.user!.id, { month, qtySold: input.qtySold, note: input.note || undefined });
    response.status(created ? 201 : 200).json({ entry, message: created ? 'Data bulanan berhasil ditambahkan.' : 'Data bulanan berhasil diperbarui.' });
  });

  app.delete('/api/beverage-sales/:month', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    await store.deleteBeverageSales(request.user!.id, monthSchema.parse(request.params.month));
    response.json({ message: 'Data bulanan berhasil dihapus.' });
  });

  app.post('/api/master/menus', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const menu = await store.saveMenu(request.user!.id, menuMasterSchema.parse(request.body));
    response.status(201).json({ menu, message: 'Menu berhasil dibuat.' });
  });

  app.put('/api/master/menus/:id', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const menu = await store.saveMenu(request.user!.id, { ...menuMasterSchema.parse(request.body), id: Number(request.params.id) });
    response.json({ menu, message: 'Menu berhasil diperbarui.' });
  });

  app.post('/api/master/inventory', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const item = await store.saveInventoryItem(request.user!.id, inventoryMasterSchema.parse(request.body));
    response.status(201).json({ item, message: 'Barang inventory berhasil dibuat.' });
  });

  app.put('/api/master/inventory/:id', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const item = await store.saveInventoryItem(request.user!.id, { ...inventoryMasterSchema.parse(request.body), id: Number(request.params.id) });
    response.json({ item, message: 'Barang inventory berhasil diperbarui.' });
  });

  app.put('/api/master/shifts/:id', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const shift = await store.saveShift(request.user!.id, { ...shiftMasterSchema.parse(request.body), id: Number(request.params.id) });
    response.json({ shift, message: 'Jadwal shift berhasil diperbarui.' });
  });

  app.get('/api/dashboard/staff', requireRole('STAFF'), (request: AuthRequest, response) => {
    const now = requestTime(request);
    const shiftAccess = buildShiftAccess(store.activeShifts, now);
    const reports = store.reports.filter((report) => report.submittedBy === request.user!.id)
      .sort(sortReports).slice(0, 8).map((report) => enrichReport(report, now));
    const availableShifts = shiftAccess.availability.map(({ shift, access }) => {
      const report = store.reports.find((candidate) => candidate.operationalDate === access.operationalDate && candidate.shiftId === shift.id && candidate.status !== 'CANCELLED');
      return { ...shift, access, report: report ? enrichReport(report, now) : null };
    });
    // Shift terlewat: belum ada laporan (atau draft-nya dibatalkan), atau draft milik staff ini belum dikirim.
    const missedReports = findLateShifts(store.activeShifts, now).flatMap(({ shift, access }) => {
      const report = store.reports.find((candidate) => candidate.operationalDate === access.operationalDate && candidate.shiftId === shift.id && candidate.status !== 'CANCELLED');
      if (report && (report.status !== 'DRAFT' || report.submittedBy !== request.user!.id)) return [];
      return [{ shift, access, reportId: report?.id ?? null }];
    });
    const recordedShiftCount = store.reports.filter((report) =>
      report.operationalDate === shiftAccess.contextOperationalDate && report.status === 'RECORDED').length;
    response.json({
      serverNow: shiftAccess.serverNow,
      contextOperationalDate: shiftAccess.contextOperationalDate,
      submitLeadMinutes: shiftAccess.submitLeadMinutes,
      recordedShiftCount,
      requiredShiftCount: requiredShiftCount(shiftAccess.contextOperationalDate),
      availableShifts,
      missedReports,
      recentReports: reports,
    });
  });

  app.get('/api/dashboard/management', requireRole('MANAGEMENT'), (_request, response) => {
    const daily = buildDailyRecaps();
    const today = daily.find((item) => item.operationalDate === toJakartaDate()) || emptyDaily(toJakartaDate());
    const openFlags = store.reports.flatMap((report) => report.flags.filter((flag) => !flag.isResolved).map((flag) => ({
      ...flag, reportId: report.id, reportNo: report.reportNo, operationalDate: report.operationalDate,
      shiftName: store.shifts.find((shift) => shift.id === report.shiftId)?.name,
    }))).slice(-8).reverse();
    const attentionReports = store.reports.filter((report) => report.status === 'RECORDED' && report.flags.some((flag) => !flag.isResolved)).sort(sortReports);
    const todayShifts = store.shifts.map((shift) => {
      const report = store.reports.find((item) => item.operationalDate === today.operationalDate && item.shiftId === shift.id && item.status !== 'CANCELLED');
      return { id: shift.id, name: shift.name, isActive: shift.isActive, report: report ? enrichReport(report) : null };
    }).filter((item) => item.isActive || item.report);
    response.json({ today, todayShifts, flaggedReportCount: attentionReports.length,
      attentionReports: attentionReports.slice(0, 5).map((report) => ({ id: report.id, operationalDate: report.operationalDate, shiftName: store.shifts.find((shift) => shift.id === report.shiftId)?.name, shift: store.shifts.find((shift) => shift.id === report.shiftId), flagCount: report.flags.filter((flag) => !flag.isResolved).length })),
      trend: daily.slice(-7), openFlags, recentReports: [...store.reports].sort(sortReports).slice(0, 6).map((report) => enrichReport(report)) });
  });

  app.get('/api/recaps', requireRole('MANAGEMENT'), (request, response) => {
    const daily = buildDailyRecaps();
    const monthly = buildMonthlyRecaps(daily);
    const selectedMonth = typeof request.query.month === 'string' && /^\d{4}-\d{2}$/.test(request.query.month)
      ? request.query.month : toJakartaDate().slice(0, 7);
    response.json({
      selectedMonth,
      daily: daily.filter((item) => item.operationalDate.startsWith(selectedMonth)),
      monthly,
      selected: monthly.find((item) => item.reportMonth === selectedMonth) || emptyMonthly(selectedMonth),
    });
  });

  app.get('/api/audit-logs', requireRole('MANAGEMENT'), async (request, response) => {
    response.json({ auditLogs: await store.listAuditLogs(Number(request.query.limit || 100)) });
  });

  app.get('/api/shift-reports', (request: AuthRequest, response) => {
    const reports = store.reports.filter((report) => request.user!.role === 'MANAGEMENT' || report.submittedBy === request.user!.id);
    response.json({ reports: reports.sort(sortReports).map((report) => enrichReport(report)) });
  });

  app.post('/api/shift-reports', requireRole('STAFF'), async (request: AuthRequest, response) => {
    const { shiftId, operationalDate } = createReportSchema.parse(request.body);
    const now = requestTime(request);
    const shiftExists = store.activeShifts.some((shift) => shift.id === shiftId);
    const access = !shiftExists ? undefined : operationalDate
      ? accessForReport(store.shifts, shiftId, operationalDate, now)
      : buildShiftAccess(store.activeShifts, now).availability.find((item) => item.shift.id === shiftId)?.access;
    if (!access?.canCreate) return response.status(422).json({ message: access?.message || 'Shift tidak tersedia.' });
    const report = await store.createDraft(request.user!.id, shiftId, access.operationalDate);
    if (report.submittedBy !== request.user!.id) {
      const submitter = store.users.find((candidate) => candidate.id === report.submittedBy);
      return response.status(409).json({ message: `Laporan shift ini sudah diambil oleh ${submitter?.fullName || 'staff lain'}.` });
    }
    return response.status(201).json({ report: enrichReport(report, now) });
  });

  app.get('/api/shift-reports/:id', (request: AuthRequest, response) => {
    const report = findAuthorizedReport(Number(request.params.id), request);
    response.json({ report: enrichReport(report, requestTime(request)) });
  });

  app.put('/api/shift-reports/:id', requireRole('STAFF'), async (request: AuthRequest, response) => {
    const report = findAuthorizedReport(Number(request.params.id), request);
    if (!['DRAFT', 'REOPENED'].includes(report.status)) return response.status(409).json({ message: 'Laporan sudah dikunci dan tidak dapat diubah.' });
    const now = requestTime(request);
    const access = accessForReport(store.shifts, report.shiftId, report.operationalDate, now);
    if (report.status === 'DRAFT' && !access.canEdit) return response.status(422).json({ message: access.message });
    const input = updateReportSchema.parse(request.body);
    const updated = await store.updateDraft(report, input);
    response.json({ report: enrichReport(updated, now), message: 'Draft berhasil disimpan.' });
  });

  app.post('/api/shift-reports/:id/submit', requireRole('STAFF'), async (request: AuthRequest, response) => {
    const report = findAuthorizedReport(Number(request.params.id), request);
    if (!['DRAFT', 'REOPENED'].includes(report.status)) return response.status(409).json({ message: 'Laporan sudah dikirim.' });
    const now = requestTime(request);
    const access = accessForReport(store.shifts, report.shiftId, report.operationalDate, now);
    if (report.status === 'DRAFT' && !access.canSubmit) return response.status(422).json({ message: access.message });
    const { lateReason } = submitSchema.parse(request.body ?? {});
    const isLate = report.status === 'DRAFT' && access.isLate;
    if (isLate && !lateReason) return response.status(422).json({ message: 'Laporan terlambat wajib memiliki alasan minimal 10 karakter.' });
    const requiredInventoryIds = store.inventoryItems.filter((item) => item.isActive).map((item) => item.id);
    const provided = new Set(report.inventory.map((line) => line.inventoryItemId));
    if (requiredInventoryIds.some((id) => !provided.has(id))) return response.status(422).json({ message: 'Seluruh barang inventory aktif wajib diisi.' });
    if (report.sales.length === 0 && !report.shiftNote?.trim()) return response.status(422).json({ message: 'Laporan tanpa penjualan wajib memiliki catatan shift.' });
    const recorded = await store.submit(report, isLate ? lateReason : undefined);
    response.json({ report: enrichReport(recorded, now), message: 'Laporan berhasil direkam dan masuk ke rekap Management.' });
  });

  app.post('/api/shift-reports/:id/reopen', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const report = findAuthorizedReport(Number(request.params.id), request);
    const { reason } = reopenSchema.parse(request.body);
    const reopened = await store.reopenReport(request.user!.id, report.id, reason);
    response.json({ report: enrichReport(reopened, requestTime(request)), message: 'Laporan dibuka kembali untuk dikoreksi oleh submitted by semula.' });
  });

  app.post('/api/shift-reports/:id/assign', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const report = findAuthorizedReport(Number(request.params.id), request);
    const { assigneeId, reason } = assignSchema.parse(request.body);
    const assigned = await store.assignReport(request.user!.id, report.id, assigneeId, reason);
    const enriched = enrichReport(assigned, requestTime(request));
    response.json({ report: enriched, message: `Penanggung jawab laporan dialihkan ke ${enriched.submittedByName}.` });
  });

  app.post('/api/shift-reports/:id/cancel', requireRole('MANAGEMENT'), async (request: AuthRequest, response) => {
    const report = findAuthorizedReport(Number(request.params.id), request);
    const { reason } = cancelSchema.parse(request.body);
    const cancelled = await store.cancelReport(request.user!.id, report.id, reason);
    response.json({ report: enrichReport(cancelled, requestTime(request)), message: 'Draft dibatalkan. Shift dapat dibuka kembali oleh staff.' });
  });

  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    if (error instanceof z.ZodError) return response.status(400).json({ message: 'Data belum valid.', issues: error.issues });
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan pada server.';
    const status = typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number'
      ? error.status : 500;
    return response.status(status).json({ message });
  });
  return app;
}

function findAuthorizedReport(id: number, request: AuthRequest) {
  const report = store.reports.find((candidate) => candidate.id === id);
  if (!report) throw Object.assign(new Error('Laporan tidak ditemukan.'), { status: 404 });
  if (request.user!.role !== 'MANAGEMENT' && report.submittedBy !== request.user!.id) {
    throw Object.assign(new Error('Anda tidak memiliki akses ke laporan ini.'), { status: 403 });
  }
  return report;
}

function enrichReport(report: ShiftReport, now = new Date()) {
  const shift = store.shifts.find((candidate) => candidate.id === report.shiftId);
  const submitter = store.users.find((candidate) => candidate.id === report.submittedBy);
  const access = accessForReport(store.shifts, report.shiftId, report.operationalDate, now);
  return { ...report, shift, access, submittedByName: submitter?.fullName, totals: sumSales(report.sales) };
}

const generateTemporaryPassword = () => `${randomBytes(12).toString('base64url')}!Aa9`;
const requestTime = (request: Request) => resolveRequestTime(request.header('x-demo-now'));
const publicMasterUser = (user: typeof store.users[number]) => ({
  id: user.id, fullName: user.fullName, email: user.email, role: user.role, isActive: user.isActive, mustChangePassword: user.mustChangePassword,
});

/** Hari dengan laporan dari jadwal lama dinilai memakai jumlah shift jadwal lama. */
function requiredShiftCount(date: string) {
  const retired = store.shifts.filter((shift) => !shift.isActive);
  const usesOldSchedule = store.reports.some((report) => report.operationalDate === date && report.status !== 'CANCELLED' && retired.some((shift) => shift.id === report.shiftId));
  return (usesOldSchedule ? retired : store.activeShifts).length;
}

function buildDailyRecaps() {
  const dates = [...new Set(store.reports.map((report) => report.operationalDate))].sort();
  return dates.map((date) => {
    const reports = store.reports.filter((report) => report.operationalDate === date && report.status === 'RECORDED');
    const totals = reports.map((report) => sumSales(report.sales));
    const required = requiredShiftCount(date);
    return {
      operationalDate: date, recordedShiftCount: reports.length, requiredShiftCount: required,
      isComplete: reports.length >= required,
      totalQtySold: totals.reduce((sum, item) => sum + item.totalQty, 0),
      totalSalesAmount: reports.reduce((sum, report) => sum + report.totalSalesAmount, 0),
      totalCommissionAmount: reports.reduce((sum, report) => sum + report.totalCommissionAmount, 0),
      flagCount: reports.reduce((sum, report) => sum + report.flags.length, 0),
    };
  });
}

function buildMonthlyRecaps(daily = buildDailyRecaps()) {
  const months = [...new Set(daily.map((item) => item.operationalDate.slice(0, 7)))].sort();
  return months.map((reportMonth) => {
    const days = daily.filter((item) => item.operationalDate.startsWith(reportMonth));
    const totalSalesAmount = days.reduce((sum, item) => sum + item.totalSalesAmount, 0);
    return {
      reportMonth, operationalDayCount: days.length, completeDayCount: days.filter((item) => item.isComplete).length,
      totalQtySold: days.reduce((sum, item) => sum + item.totalQtySold, 0), totalSalesAmount,
      totalCommissionAmount: days.reduce((sum, item) => sum + item.totalCommissionAmount, 0),
      flagCount: days.reduce((sum, item) => sum + item.flagCount, 0),
      averageDailySales: days.length ? totalSalesAmount / days.length : 0,
    };
  });
}

const emptyDaily = (date: string) => ({ operationalDate: date, recordedShiftCount: 0, requiredShiftCount: requiredShiftCount(date), isComplete: false, totalQtySold: 0, totalSalesAmount: 0, totalCommissionAmount: 0, flagCount: 0 });
const emptyMonthly = (reportMonth: string) => ({ reportMonth, operationalDayCount: 0, completeDayCount: 0, totalQtySold: 0, totalSalesAmount: 0, totalCommissionAmount: 0, flagCount: 0, averageDailySales: 0 });
const sortReports = (a: ShiftReport, b: ShiftReport) => store.reportOrder(b).localeCompare(store.reportOrder(a));

