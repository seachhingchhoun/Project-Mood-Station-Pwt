import type { KeyboardEvent } from 'react';

const fractionalUnits = new Set([
  'g', 'gr', 'gram', 'kg', 'kilogram', 'mg',
  'ml', 'milliliter', 'millilitre', 'l', 'ltr', 'liter', 'litre', 'cc',
  'mm', 'cm', 'm', 'meter', 'metre', 'oz', 'lb',
]);

const normalizeUnit = (unit: string) => unit.trim().toLowerCase().replaceAll('.', '');

export const allowsFractionalQuantity = (unit: string) => fractionalUnits.has(normalizeUnit(unit));
export const quantityStep = (unit: string) => allowsFractionalQuantity(unit) ? 0.001 : 1;
export const quantityInputMode = (unit: string) => allowsFractionalQuantity(unit) ? 'decimal' as const : 'numeric' as const;

export const normalizeQuantity = (value: number, unit: string) => {
  if (!Number.isFinite(value)) return 0;
  return allowsFractionalQuantity(unit) ? Math.round(value * 1000) / 1000 : Math.round(value);
};

export function blockInvalidQuantityKey(event: KeyboardEvent<HTMLInputElement>, unit: string, allowNegative = false) {
  const blocked = ['e', 'E', '+'];
  if (!allowsFractionalQuantity(unit)) blocked.push('.', ',');
  if (!allowNegative) blocked.push('-');
  if (blocked.includes(event.key)) event.preventDefault();
}
