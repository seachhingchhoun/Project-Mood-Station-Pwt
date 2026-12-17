import type { InventoryItem, InventoryLine, MenuItem, ReportFlag, SalesLine } from './types.js';
import { assertQuantityMatchesUnit } from './quantity.js';

export interface SalesInput {
  menuItemId: number;
  qtySold: number;
  note?: string;
}

export interface InventoryInput {
  inventoryItemId: number;
  openingQty: number;
  incomingQty: number;
  outgoingQty: number;
  actualEndingQty: number;
  note?: string;
}

export interface InventoryOutgoingInput {
  inventoryItemId: number;
  outgoingQty: number;
}

export function calculateSystemInventoryLines(
  inputs: InventoryOutgoingInput[],
  currentLines: InventoryLine[],
  items: InventoryItem[],
): InventoryLine[] {
  const seen = new Set<number>();
  return inputs.map((input) => {
    if (seen.has(input.inventoryItemId)) throw new Error('Barang inventory tidak boleh dicatat dua kali.');
    seen.add(input.inventoryItemId);
    const item = items.find((candidate) => candidate.id === input.inventoryItemId && candidate.isActive);
    const current = currentLines.find((line) => line.inventoryItemId === input.inventoryItemId);
    if (!item || !current) throw new Error('Barang inventory tidak aktif atau tidak ditemukan.');
    assertQuantityMatchesUnit(input.outgoingQty, item.unit, `Qty keluar ${item.name}`);
    if (input.outgoingQty < 0) throw Object.assign(new Error(`Qty keluar ${item.name} tidak boleh negatif.`), { status: 422 });
    // Qty keluar dicatat apa adanya. Bila melebihi stok sistem, stok fisik tidak mungkin minus:
    // stok akhir aktual menjadi 0 dan kelebihannya tampil sebagai selisih.
    const expectedEndingQty = roundQty(current.openingQty + current.incomingQty - input.outgoingQty);
    const actualEndingQty = Math.max(0, expectedEndingQty);
    return {
      ...current,
      itemCodeSnapshot: item.code,
      itemNameSnapshot: item.name,
      unitSnapshot: item.unit,
      outgoingQty: input.outgoingQty,
      expectedEndingQty,
      actualEndingQty,
      varianceQty: roundQty(actualEndingQty - expectedEndingQty),
      minimumStockSnapshot: item.minimumStock,
      varianceToleranceSnapshot: item.varianceTolerance,
      note: undefined,
    };
  });
}

export function calculateSalesLines(inputs: SalesInput[], menus: MenuItem[]): SalesLine[] {
  const seen = new Set<number>();
  return inputs
    .filter((input) => input.qtySold > 0)
    .map((input) => {
      if (!Number.isInteger(input.qtySold)) throw new Error('Qty penjualan harus berupa bilangan bulat.');
      if (seen.has(input.menuItemId)) throw new Error('Menu yang sama tidak boleh dicatat dua kali.');
      seen.add(input.menuItemId);
      const menu = menus.find((candidate) => candidate.id === input.menuItemId && candidate.isActive);
      if (!menu) throw new Error('Menu tidak aktif atau tidak ditemukan.');
      return {
        menuItemId: menu.id,
        menuCodeSnapshot: menu.code,
        menuNameSnapshot: menu.name,
        qtySold: input.qtySold,
        unitPriceSnapshot: menu.price,
        commissionSnapshot: menu.commissionPerUnit,
        lineSalesTotal: roundMoney(input.qtySold * menu.price),
        lineCommissionTotal: roundMoney(input.qtySold * menu.commissionPerUnit),
        note: input.note,
      };
    });
}

export function calculateInventoryLines(
  inputs: InventoryInput[],
  items: InventoryItem[],
): InventoryLine[] {
  const seen = new Set<number>();
  return inputs.map((input) => {
    if (seen.has(input.inventoryItemId)) throw new Error('Barang inventory tidak boleh dicatat dua kali.');
    seen.add(input.inventoryItemId);
    const item = items.find((candidate) => candidate.id === input.inventoryItemId && candidate.isActive);
    if (!item) throw new Error('Barang inventory tidak aktif atau tidak ditemukan.');
    assertQuantityMatchesUnit(input.openingQty, item.unit, `Stok awal ${item.name}`);
    assertQuantityMatchesUnit(input.incomingQty, item.unit, `Qty masuk ${item.name}`);
    assertQuantityMatchesUnit(input.outgoingQty, item.unit, `Qty keluar ${item.name}`);
    assertQuantityMatchesUnit(input.actualEndingQty, item.unit, `Stok aktual ${item.name}`);
    const expectedEndingQty = roundQty(input.openingQty + input.incomingQty - input.outgoingQty);
    const varianceQty = roundQty(input.actualEndingQty - expectedEndingQty);
    return {
      inventoryItemId: item.id,
      itemCodeSnapshot: item.code,
      itemNameSnapshot: item.name,
      unitSnapshot: item.unit,
      openingQty: input.openingQty,
      incomingQty: input.incomingQty,
      outgoingQty: input.outgoingQty,
      expectedEndingQty,
      actualEndingQty: input.actualEndingQty,
      varianceQty,
      minimumStockSnapshot: item.minimumStock,
      varianceToleranceSnapshot: item.varianceTolerance,
      note: input.note,
    };
  });
}

export function createOperationalFlags(lines: InventoryLine[], nextFlagId: () => number, lateReason?: string, autoFlag?: Pick<ReportFlag, 'severity' | 'message'>): ReportFlag[] {
  const flags: ReportFlag[] = [];
  if (autoFlag) flags.push({ id: nextFlagId(), type: 'AUTO_SUBMITTED', ...autoFlag, isResolved: false });
  if (lateReason) {
    flags.push({
      id: nextFlagId(),
      type: 'LATE_SUBMISSION',
      severity: 'WARNING',
      message: `Laporan dikirim terlambat. Alasan: ${lateReason}`,
      isResolved: false,
    });
  }
  for (const line of lines) {
    if (line.expectedEndingQty < 0) {
      flags.push({
        id: nextFlagId(),
        type: 'STOCK_CONTINUITY',
        severity: 'CRITICAL',
        message: `${line.itemNameSnapshot} keluar ${formatQty(line.outgoingQty)} ${line.unitSnapshot}, melebihi stok sistem ${formatQty(roundQty(line.openingQty + line.incomingQty))} ${line.unitSnapshot}. Periksa pembelian atau stok awal yang belum tercatat.`,
        isResolved: false,
      });
    } else if (Math.abs(line.varianceQty) > line.varianceToleranceSnapshot) {
      flags.push({
        id: nextFlagId(),
        type: 'INVENTORY_VARIANCE',
        severity: 'WARNING',
        message: `${line.itemNameSnapshot} memiliki selisih ${formatQty(line.varianceQty)} ${line.unitSnapshot}.`,
        isResolved: false,
      });
    }
    if (line.actualEndingQty < line.minimumStockSnapshot) {
      flags.push({
        id: nextFlagId(),
        type: 'LOW_STOCK',
        severity: line.actualEndingQty <= 0 ? 'CRITICAL' : 'WARNING',
        message: `${line.itemNameSnapshot} berada di bawah stok minimum.`,
        isResolved: false,
      });
    }
  }
  return flags;
}

export const sumSales = (lines: SalesLine[]) => ({
  totalQty: roundQty(lines.reduce((sum, line) => sum + line.qtySold, 0)),
  totalSales: roundMoney(lines.reduce((sum, line) => sum + line.lineSalesTotal, 0)),
  totalCommission: roundMoney(lines.reduce((sum, line) => sum + line.lineCommissionTotal, 0)),
});

export const roundMoney = (value: number) => Math.round(value * 100) / 100;
export const roundQty = (value: number) => Math.round(value * 1000) / 1000;
const formatQty = (value: number) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(value);

