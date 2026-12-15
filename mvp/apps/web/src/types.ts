export type Role = 'STAFF' | 'MANAGEMENT';
export type ReportStatus = 'DRAFT' | 'SUBMITTED' | 'RECORDED' | 'REOPENED' | 'CANCELLED';
export type ShiftAccessState = 'ACTIVE' | 'GRACE' | 'LATE' | 'UPCOMING' | 'EXPIRED';

export interface User { id: number; fullName: string; email: string; role: Role; mustChangePassword: boolean }
export interface Shift { id: number; code: string; name: string; startTime: string; endTime: string; crossesMidnight: boolean; deadlineMinutes: number; isActive: boolean }
export interface MenuItem { id: number; code: string; name: string; category: string; price: number; commissionPerUnit: number; isActive: boolean }
export interface InventoryItem { id: number; code: string; name: string; category: string; unit: string; minimumStock: number; varianceTolerance: number; isActive: boolean }
export interface SalesLine { menuItemId: number; menuNameSnapshot: string; qtySold: number; unitPriceSnapshot: number; commissionSnapshot: number; lineSalesTotal: number; lineCommissionTotal: number; note?: string }
export interface InventoryLine { inventoryItemId: number; itemNameSnapshot: string; unitSnapshot: string; openingQty: number; incomingQty: number; outgoingQty: number; expectedEndingQty: number; actualEndingQty: number; varianceQty: number; minimumStockSnapshot: number; varianceToleranceSnapshot: number; note?: string }
export interface ReportFlag { id: number; type: string; severity: 'INFO' | 'WARNING' | 'CRITICAL'; message: string; isResolved: boolean }
export interface ShiftAccess {
  shiftId: number; operationalDate: string; state: ShiftAccessState;
  canCreate: boolean; canEdit: boolean; canSubmit: boolean; isCurrentShift: boolean; isLate: boolean; serverNow: string;
  startsAt: string; endsAt: string; submitOpensAt: string; closesAt: string; lateUntil: string; message: string;
}
export interface ShiftReport {
  id: number; reportNo: string; operationalDate: string; shiftId: number; submittedBy: number;
  submittedByName: string; status: ReportStatus; shiftNote?: string; lateReason?: string; updatedAt: string; shift: Shift; access: ShiftAccess;
  sales: SalesLine[]; inventory: InventoryLine[]; flags: ReportFlag[];
  totalSalesAmount: number; totalCommissionAmount: number; submittedAt?: string; recordedAt?: string;
  totals: { totalQty: number; totalSales: number; totalCommission: number };
}
export interface DailyRecap { operationalDate: string; recordedShiftCount: number; requiredShiftCount: number; isComplete: boolean; totalQtySold: number; totalSalesAmount: number; totalCommissionAmount: number; flagCount: number }
export interface MonthlyRecap { reportMonth: string; operationalDayCount: number; completeDayCount: number; totalQtySold: number; totalSalesAmount: number; totalCommissionAmount: number; flagCount: number; averageDailySales: number }
export interface AuditLog { id: number; actorUserId?: number; actorName?: string; action: string; entityType: string; entityId?: number; oldValues?: unknown; newValues?: unknown; createdAt: string }
export interface PurchaseLine { inventoryItemId: number; itemNameSnapshot: string; unitSnapshot: string; quantity: number; unitCost: number; lineTotal: number }
export interface Purchase { id: number; purchaseNo: string; purchaseDate: string; supplierName?: string; status: 'DRAFT' | 'CONFIRMED' | 'CANCELLED'; totalAmount: number; note?: string; recordedBy: number; confirmedAt?: string; createdAt: string; lines: PurchaseLine[] }
export interface StockAdjustment { id: number; adjustmentNo: string; inventoryItemId: number; itemName: string; unit: string; quantityBefore: number; quantityDelta: number; quantityAfter: number; reason: string; status: 'POSTED' | 'REVERSED'; adjustedBy: number; adjustedAt: string; reversedAt?: string; reversalReason?: string }
export interface StockMovement { id: number; inventoryItemId: number; itemName: string; unit: string; movementType: 'PURCHASE_IN' | 'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'REVERSAL'; quantityDelta: number; note?: string; occurredAt: string; recordedBy: number }
export interface BeverageEntry { month: string; qtySold: number; note?: string; recordedBy: number; updatedAt: string }
export interface BeverageForecast {
  ready: boolean; alphaMode: 'auto' | 'manual'; alpha: number | null; minimumMonths: number;
  nextMonth: string | null; forecast: number | null; mae: number | null; mse: number | null; mape: number | null;
  missingMonths: string[]; currentMonth: string; entries: BeverageEntry[];
  history: { month: string; actual: number; fitted: number | null }[];
}
export interface InventoryPosition { inventoryItemId: number; itemName: string; unit: string; quantity: number; minimumStock: number }

