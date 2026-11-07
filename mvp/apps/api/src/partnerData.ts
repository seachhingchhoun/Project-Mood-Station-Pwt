import type { InventoryItem, MenuItem } from './types.js';

export const partnerMenus: MenuItem[] = [
  { id: 1, code: 'MSM-001', name: 'Choco Mood Cheesecake', category: 'Dessert', price: 23000, commissionPerUnit: 500, isActive: true },
  { id: 2, code: 'MSM-002', name: 'Hot Cappuccino', category: 'Coffee', price: 7000, commissionPerUnit: 500, isActive: true },
  { id: 3, code: 'MSM-003', name: 'Hot Hazelnut', category: 'Coffee', price: 9000, commissionPerUnit: 500, isActive: true },
  { id: 4, code: 'MSM-004', name: 'Iced Almond Latte', category: 'Coffee', price: 13000, commissionPerUnit: 500, isActive: true },
  { id: 5, code: 'MSM-005', name: 'Iced Americano', category: 'Coffee', price: 13000, commissionPerUnit: 500, isActive: true },
  { id: 6, code: 'MSM-006', name: 'Iced Blue Senata', category: 'Signature', price: 17000, commissionPerUnit: 500, isActive: true },
  { id: 7, code: 'MSM-007', name: 'Iced Cappuccino', category: 'Coffee', price: 15000, commissionPerUnit: 500, isActive: true },
  { id: 8, code: 'MSM-008', name: 'Iced Caramel Latte', category: 'Coffee', price: 13000, commissionPerUnit: 500, isActive: true },
  { id: 9, code: 'MSM-009', name: 'Iced Hazelnut', category: 'Coffee', price: 13000, commissionPerUnit: 500, isActive: true },
  { id: 10, code: 'MSM-010', name: 'Iced Vanilla Latte', category: 'Coffee', price: 13000, commissionPerUnit: 500, isActive: true },
  { id: 11, code: 'MSM-011', name: 'Hot Tea', category: 'Tea', price: 6000, commissionPerUnit: 500, isActive: true },
  { id: 12, code: 'MSM-012', name: 'Iced Chocolate Bliss', category: 'Non Coffee', price: 15000, commissionPerUnit: 500, isActive: true },
  { id: 13, code: 'MSM-013', name: 'Iced Matcha Latte', category: 'Non Coffee', price: 17000, commissionPerUnit: 500, isActive: true },
  { id: 14, code: 'MSM-014', name: 'Iced Tea', category: 'Tea', price: 8000, commissionPerUnit: 500, isActive: true },
  { id: 15, code: 'MSM-015', name: 'Iced Teh Tarik', category: 'Tea', price: 15000, commissionPerUnit: 500, isActive: true },
  { id: 16, code: 'MSM-016', name: 'Mineral Water', category: 'Beverage', price: 5000, commissionPerUnit: 500, isActive: true },
  { id: 17, code: 'MSM-017', name: 'Mie Goreng', category: 'Food', price: 8000, commissionPerUnit: 500, isActive: true },
  { id: 18, code: 'MSM-018', name: 'Mie Goreng Telur', category: 'Food', price: 11000, commissionPerUnit: 500, isActive: true },
  { id: 19, code: 'MSM-019', name: 'Mie Kuah', category: 'Food', price: 8000, commissionPerUnit: 500, isActive: true },
  { id: 20, code: 'MSM-020', name: 'Mie Kuah Telur', category: 'Food', price: 11000, commissionPerUnit: 500, isActive: true },
  { id: 21, code: 'MSM-021', name: 'C. Bulgogi', category: 'Rice Bowl', price: 29000, commissionPerUnit: 500, isActive: true },
  { id: 22, code: 'MSM-022', name: 'C. Spicy', category: 'Rice Bowl', price: 29000, commissionPerUnit: 500, isActive: true },
  { id: 23, code: 'MSM-023', name: 'Spicy Beef Bowl', category: 'Rice Bowl', price: 11000, commissionPerUnit: 500, isActive: true },
  { id: 24, code: 'MSM-024', name: 'Cireng', category: 'Snack', price: 8000, commissionPerUnit: 500, isActive: true },
  { id: 25, code: 'MSM-025', name: 'Dimsum', category: 'Snack', price: 11000, commissionPerUnit: 500, isActive: true },
  { id: 26, code: 'MSM-026', name: 'Dimsum Plamboyan', category: 'Snack', price: 14000, commissionPerUnit: 500, isActive: true },
  { id: 27, code: 'MSM-027', name: 'French Fries', category: 'Snack', price: 9000, commissionPerUnit: 500, isActive: true },
  { id: 28, code: 'MSM-028', name: 'Otak-otak', category: 'Snack', price: 8000, commissionPerUnit: 500, isActive: true },
];

const inventoryNames: Array<[string, string]> = [
  ['Cup Panas', 'Packaging'], ['Cup Dingin', 'Packaging'], ['Cup Camilan', 'Packaging'], ['Cup Ricebowl', 'Packaging'],
  ['Tutup Cup Panas', 'Packaging'], ['Tutup Cup Dingin', 'Packaging'], ['Tutup Cup Ricebowl', 'Packaging'],
  ['Air Mineral', 'Beverage Stock'], ['Cappuccino NS', 'Beverage Stock'], ['Cappuccino WS', 'Beverage Stock'],
  ['Caramel Latte NS', 'Beverage Stock'], ['Caramel Latte WS', 'Beverage Stock'], ['Hazelnut NS', 'Beverage Stock'],
  ['Hazelnut WS', 'Beverage Stock'], ['Vanilla Latte NS', 'Beverage Stock'], ['Vanilla Latte WS', 'Beverage Stock'],
  ['Almond Latte NS', 'Beverage Stock'], ['Almond Latte WS', 'Beverage Stock'], ['Americano', 'Beverage Stock'],
  ['Teh Tarik', 'Beverage Stock'], ['Coklat', 'Beverage Stock'], ['Sugar Ice', 'Beverage Stock'], ['Sugar Hot', 'Beverage Stock'],
  ['Mie Goreng', 'Food Stock'], ['Mie Kuah', 'Food Stock'], ['Telur', 'Food Stock'], ['C. Spicy', 'Food Stock'],
  ['C. Bulgogi', 'Food Stock'], ['B. Bulgogi', 'Food Stock'], ['Otak-otak', 'Food Stock'], ['Cireng', 'Food Stock'],
  ['French Fries', 'Food Stock'], ['Dimsum', 'Food Stock'], ['Dimsum Rawit', 'Food Stock'], ['Dimsum Plamboyan', 'Food Stock'],
  ['Mini Pao', 'Food Stock'], ['Iced Caramel Latte', 'Ready Product'], ['Iced Hazelnut', 'Ready Product'],
  ['Iced Almond Latte', 'Ready Product'], ['Iced Vanilla Latte', 'Ready Product'], ['Iced Cappuccino', 'Ready Product'],
  ['Iced Matcha Latte', 'Ready Product'], ['Iced Blue Senata', 'Ready Product'], ['Choco Cheesecake', 'Food Stock'],
  ['Sambal Terasi', 'Food Stock'], ['Oishi Sponge', 'Snack Stock'], ['Tango Vanilla', 'Snack Stock'],
  ['Qtela Balado', 'Snack Stock'], ['Chitato', 'Snack Stock'],
];

export const partnerInventoryItems: InventoryItem[] = inventoryNames.map(([name, category], index) => ({
  id: index + 1,
  code: `MSI-${String(index + 1).padStart(3, '0')}`,
  name,
  category,
  unit: 'pcs',
  minimumStock: 0,
  varianceTolerance: 0,
  isActive: true,
}));

const closingQuantities = [391, 410, 390, 174, 390, 826, 118, 14, 56, 93, 59, 98, 89, 50, 40, 33, 33, 34, 124, 48, 68, 40, 21, 107, 111, 52, 11, 7, 12, 80, 57, 27, 169, 29, 51, 76, 85, 89, 81, 100, 99, 49, 107, 8, 109, 10, 13, 20, 5];
export const partnerClosingStock = new Map(partnerInventoryItems.map((item, index) => [item.code, closingQuantities[index]]));
