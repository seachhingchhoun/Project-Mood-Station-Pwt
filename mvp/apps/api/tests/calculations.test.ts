import { describe, expect, it } from 'vitest';
import { calculateInventoryLines, calculateSalesLines, createOperationalFlags, sumSales } from '../src/calculations.js';

const menus = [{ id: 1, code: 'M1', name: 'Coffee', category: 'Drink', price: 18000, commissionPerUnit: 500, isActive: true }];
const items = [{ id: 1, code: 'I1', name: 'Cup', category: 'Packaging', unit: 'pcs', minimumStock: 10, varianceTolerance: 1, isActive: true }];

describe('shift calculations', () => {
  it('uses price and commission snapshots', () => {
    const lines = calculateSalesLines([{ menuItemId: 1, qtySold: 3 }], menus);
    expect(sumSales(lines)).toEqual({ totalQty: 3, totalSales: 54000, totalCommission: 1500 });
  });

  it('rejects decimal sold quantity', () => {
    expect(() => calculateSalesLines([{ menuItemId: 1, qtySold: 1.5 }], menus)).toThrow('bilangan bulat');
  });

  it('calculates ending stock, variance, and flags without blocking recording', () => {
    let flagId = 1;
    const lines = calculateInventoryLines([{ inventoryItemId: 1, openingQty: 20, incomingQty: 2, outgoingQty: 8, actualEndingQty: 9, note: 'Physical count' }], items);
    expect(lines[0]).toMatchObject({ expectedEndingQty: 14, varianceQty: -5 });
    const flags = createOperationalFlags(lines, () => flagId++);
    expect(flags.map((flag) => flag.type)).toEqual(['INVENTORY_VARIANCE', 'LOW_STOCK']);
  });

  it('requires whole quantities for pcs but permits decimals for weight units', () => {
    expect(() => calculateInventoryLines([{ inventoryItemId: 1, openingQty: 20, incomingQty: 0.5, outgoingQty: 1, actualEndingQty: 19.5 }], items))
      .toThrow('bilangan bulat');
    const weightedItems = [{ ...items[0], unit: 'kg' }];
    const lines = calculateInventoryLines([{ inventoryItemId: 1, openingQty: 20.5, incomingQty: 0.25, outgoingQty: 1.125, actualEndingQty: 19.625 }], weightedItems);
    expect(lines[0]).toMatchObject({ expectedEndingQty: 19.625, varianceQty: 0 });
  });
});

