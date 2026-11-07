const fractionalUnits = new Set([
  'g', 'gr', 'gram', 'kg', 'kilogram', 'mg',
  'ml', 'milliliter', 'millilitre', 'l', 'ltr', 'liter', 'litre', 'cc',
  'mm', 'cm', 'm', 'meter', 'metre', 'oz', 'lb',
]);

const normalizeUnit = (unit: string) => unit.trim().toLowerCase().replaceAll('.', '');

export const allowsFractionalQuantity = (unit: string) => fractionalUnits.has(normalizeUnit(unit));

export function assertQuantityMatchesUnit(value: number, unit: string, label = 'Qty') {
  if (!Number.isFinite(value)) throw validation(`${label} harus berupa angka.`);
  if (!allowsFractionalQuantity(unit) && !Number.isInteger(value)) {
    throw validation(`${label} harus berupa bilangan bulat karena satuannya ${unit}.`);
  }
  if (allowsFractionalQuantity(unit) && Math.abs(value * 1000 - Math.round(value * 1000)) > 1e-9) {
    throw validation(`${label} maksimal memiliki 3 angka desimal untuk satuan ${unit}.`);
  }
}

const validation = (message: string) => Object.assign(new Error(message), { status: 422 });
