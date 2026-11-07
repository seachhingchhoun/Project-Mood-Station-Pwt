import { describe, expect, it } from 'vitest';
import { partnerClosingStock, partnerInventoryItems, partnerMenus } from '../src/partnerData.js';

describe('partner paper master data', () => {
  it('contains the complete menu transcription with reconciled totals', () => {
    expect(partnerMenus).toHaveLength(28);
    expect(new Set(partnerMenus.map((item) => item.code)).size).toBe(28);
    const quantities = [2, 1, 1, 2, 2, 1, 1, 10, 1, 7, 1, 3, 4, 8, 3, 4, 4, 4, 6, 4, 1, 3, 3, 3, 4, 2, 9, 4];
    expect(quantities.reduce((sum, quantity) => sum + quantity, 0)).toBe(98);
    expect(partnerMenus.reduce((sum, menu, index) => sum + menu.price * quantities[index], 0)).toBe(1154000);
    expect(quantities.reduce((sum, quantity, index) => sum + quantity * partnerMenus[index].commissionPerUnit, 0)).toBe(49000);
  });

  it('contains all 49 inventory rows and their closing stock', () => {
    expect(partnerInventoryItems).toHaveLength(49);
    expect(new Set(partnerInventoryItems.map((item) => item.code)).size).toBe(49);
    expect(partnerClosingStock.size).toBe(49);
    expect(partnerClosingStock.get('MSI-001')).toBe(391);
    expect(partnerClosingStock.get('MSI-049')).toBe(5);
  });
});
