export type Role = 'STAFF' | 'MANAGEMENT';
export type ReportStatus = 'DRAFT' | 'SUBMITTED' | 'RECORDED' | 'REOPENED' | 'CANCELLED';

export interface User {
  id: number;
  fullName: string;
  email: string;
  passwordHash: string;
  role: Role;
  isActive: boolean;
  mustChangePassword: boolean;
}

export interface Shift {
  id: number;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
  crossesMidnight: boolean;
  /** Jadwal lama dinonaktifkan, tetapi tetap disimpan agar laporan lama menampilkan jam aslinya. */
  isActive: boolean;
}

export interface MenuItem {
  id: number;
  code: string;
  name: string;
  category: string;
  price: number;
  commissionPerUnit: number;
  isActive: boolean;
}

export interface InventoryItem {
  id: number;
  code: string;
  name: string;
  category: string;
  unit: string;
  minimumStock: number;
  varianceTolerance: number;
  isActive: boolean;
}

export interface SalesLine {
  menuItemId: number;
  menuCodeSnapshot: string;
  menuNameSnapshot: string;
  qtySold: number;
  unitPriceSnapshot: number;
  commissionSnapshot: number;
  lineSalesTotal: number;
  lineCommissionTotal: number;
  note?: string;
}

export interface InventoryLine {
  inventoryItemId: number;
  itemCodeSnapshot: string;
  itemNameSnapshot: string;
  unitSnapshot: string;
  openingQty: number;
  incomingQty: number;
  outgoingQty: number;
  expectedEndingQty: number;
  actualEndingQty: number;
  varianceQty: number;
  minimumStockSnapshot: number;
  varianceToleranceSnapshot: number;
  note?: string;
}

export interface ReportFlag {
  id: number;
  type: 'AUTO_SUBMITTED' | 'LATE_SUBMISSION' | 'INVENTORY_VARIANCE' | 'LOW_STOCK' | 'STOCK_CONTINUITY' | 'UNUSUAL_VALUE';
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  message: string;
  isResolved: boolean;
}

export interface ShiftReport {
  id: number;
  reportNo: string;
  operationalDate: string;
  shiftId: number;
  submittedBy: number;
  status: ReportStatus;
  shiftNote?: string;
  /** Hanya ada pada laporan lama, dari masa ketika laporan terlambat masih bisa dikirim staff. */
  lateReason?: string;
  sales: SalesLine[];
  inventory: InventoryLine[];
  flags: ReportFlag[];
  totalSalesAmount: number;
  totalCommissionAmount: number;
  submittedAt?: string;
  recordedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthenticatedUser {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
}

export interface PurchaseLine {
  inventoryItemId: number; itemNameSnapshot: string; unitSnapshot: string;
  quantity: number; unitCost: number; lineTotal: number;
}
export interface Purchase {
  id: number; purchaseNo: string; purchaseDate: string; supplierName?: string;
  status: 'DRAFT' | 'CONFIRMED' | 'CANCELLED'; totalAmount: number; note?: string;
  recordedBy: number; confirmedAt?: string; createdAt: string; lines: PurchaseLine[];
}
export interface StockAdjustment {
  id: number; adjustmentNo: string; inventoryItemId: number; itemName: string; unit: string;
  quantityBefore: number; quantityDelta: number; quantityAfter: number; reason: string;
  status: 'POSTED' | 'REVERSED'; adjustedBy: number; adjustedAt: string;
  reversedAt?: string; reversalReason?: string;
}
export interface StockMovement {
  id: number; inventoryItemId: number; itemName: string; unit: string;
  movementType: 'OPENING_BALANCE' | 'PURCHASE_IN' | 'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'REVERSAL';
  quantityDelta: number; note?: string; occurredAt: string; recordedBy: number;
}

/** Total penjualan menu minuman per bulan; diisi manual oleh Management. */
export interface BeverageMonthlySales {
  month: string;
  qtySold: number;
  note?: string;
  recordedBy: number;
  updatedAt: string;
}

export interface AuditLog {
  id: number;
  actorUserId?: number;
  actorName?: string;
  action: string;
  entityType: string;
  entityId?: number;
  oldValues?: unknown;
  newValues?: unknown;
  createdAt: string;
}

