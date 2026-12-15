import alertIcon from '../assets/sales-today/alert.svg';
import gridIcon from '../assets/sales-today/grid.svg';
import historyIcon from '../assets/sales-today/history.svg';
import catBahanIcon from '../assets/inventory/cat-bahan.svg';
import catKemasanIcon from '../assets/inventory/cat-kemasan.svg';
import itemBahanIcon from '../assets/inventory/item-bahan.svg';
import itemKemasanIcon from '../assets/inventory/item-kemasan.svg';
import stokKeluarIcon from '../assets/inventory/stok-keluar.svg';

export type InventoryCategoryId = 'bahan' | 'kemasan';
export type InventoryTone = 'mint' | 'orange';

export interface InventoryItem {
  id: string;
  name: string;
  category: InventoryCategoryId;
  /** Stok awal (pcs) */
  openingStock: number;
  /** Pemakaian hari ini (pcs) — initial mock value */
  initialUsed: number;
}

export const INVENTORY_CATEGORIES: { id: InventoryCategoryId; label: string; icon: string; itemIcon: string; tone: InventoryTone }[] = [
  { id: 'bahan', label: 'Bahan Baku', icon: catBahanIcon, itemIcon: itemBahanIcon, tone: 'mint' },
  { id: 'kemasan', label: 'Kemasan', icon: catKemasanIcon, itemIcon: itemKemasanIcon, tone: 'orange' },
];

export const INVENTORY_ITEMS: InventoryItem[] = [
  { id: 'biji-kopi', name: 'Biji Kopi Arabica House', category: 'bahan', openingStock: 18, initialUsed: 5 },
  { id: 'matcha', name: 'Bubuk Matcha Ceremonial', category: 'bahan', openingStock: 12, initialUsed: 4 },
  { id: 'cokelat', name: 'Bubuk Cokelat Signature', category: 'bahan', openingStock: 10, initialUsed: 2 },
  { id: 'susu-uht', name: 'Susu UHT Full Cream', category: 'bahan', openingStock: 24, initialUsed: 8 },
  { id: 'susu-oat', name: 'Susu Oat Barista', category: 'bahan', openingStock: 10, initialUsed: 6 },
  { id: 'gula-aren', name: 'Gula Aren Cair', category: 'bahan', openingStock: 14, initialUsed: 2 },
  { id: 'sirup', name: 'Sirup Caramel & Vanilla', category: 'bahan', openingStock: 8, initialUsed: 0 },
  { id: 'croissant-raw', name: 'Croissant Butter (Raw)', category: 'bahan', openingStock: 30, initialUsed: 1 },
  { id: 'cup', name: 'Cup Plastik 16oz + Lid', category: 'kemasan', openingStock: 15, initialUsed: 0 },
  { id: 'paper-bag', name: 'Paper Bag & Sedotan', category: 'kemasan', openingStock: 12, initialUsed: 0 },
];

/** Stok akhir ≤ ambang ini dianggap menipis (Susu Oat Barista = 4 pcs pada desain). */
export const LOW_STOCK_THRESHOLD = 4;

export const SUMMARY_ICONS = { all: gridIcon, used: stokKeluarIcon, low: alertIcon, history: historyIcon };

export const INVENTORY_META = {
  storeName: 'MOOD STATION CAFE PURWOKERTO',
  title: 'Inventori Bahan',
  dateLabel: 'Selasa, 15 Des 2026 (08:00 – 15:00)',
  historyReports: 12,
  historyRange: '1 bulan terakhir',
  /** Lebar bar "Stok Keluar" pada desain (inset kanan 33.33%). */
  usedBarPercent: 66.67,
};

/** Contoh riwayat 1 bulan (data simulasi; teks per kartu ditebak dari lebar di Figma). */
export const INVENTORY_HISTORY = [
  { id: 'r1', dateLabel: 'Senin, 14 Des 2026', shiftLabel: 'Fulltime Malam (16.00 – 00.00)', status: 'Dikirim' },
  { id: 'r2', dateLabel: 'Minggu, 13 Des 2026', shiftLabel: 'Fulltime Malam (16.00 – 00.00)', status: 'Dikirim' },
  { id: 'r3', dateLabel: 'Sabtu, 12 Des 2026', shiftLabel: 'Shift Pagi (08.00 – 15.00)', status: 'Dikirim' },
  { id: 'r4', dateLabel: 'Jumat, 11 Des 2026', shiftLabel: 'Shift Pagi (08.00 – 15.00)', status: 'Dikirim' },
  { id: 'r5', dateLabel: 'Kamis, 10 Des 2026', shiftLabel: 'Fulltime Malam (16.00 – 00.00)', status: 'Dikirim' },
  { id: 'r6', dateLabel: 'Rabu, 9 Des 2026', shiftLabel: 'Fulltime Malam (16.00 – 00.00)', status: 'Dikirim' },
  { id: 'r7', dateLabel: 'Selasa, 8 Des 2026', shiftLabel: 'Fulltime Malam (16.00 – 00.00)', status: 'Dikirim' },
  { id: 'r8', dateLabel: 'Senin, 7 Des 2026', shiftLabel: 'Shift Pagi (08.00 – 15.00)', status: 'Dikirim' },
  { id: 'r9', dateLabel: 'Minggu, 6 Des 2026', shiftLabel: 'Fulltime Malam (16.00 – 00.00)', status: 'Dikirim' },
  { id: 'r10', dateLabel: 'Sabtu, 5 Des 2026', shiftLabel: 'Fulltime Malam (16.00 – 00.00)', status: 'Dikirim' },
  { id: 'r11', dateLabel: 'Jumat, 4 Des 2026', shiftLabel: 'Shift Pagi (08.00 – 15.00)', status: 'Dikirim' },
  { id: 'r12', dateLabel: 'Kamis, 3 Des 2026', shiftLabel: 'Fulltime Malam (16.00 – 00.00)', status: 'Dikirim' },
];

/** Contoh detail satu laporan riwayat (data simulasi; teks ditebak dari lebar di Figma). */
export const INVENTORY_HISTORY_DETAIL = {
  dateLabel: 'Senin, 14 Des 2026',
  shiftLabel: 'Fulltime Malam (16.00 – 00.00)',
  pillLabel: '28 pcs',
  totalLabel: 'Total Barang Terpakai',
  totalValue: '5 Barang',
  note: 'Laporan shift sebelumnya bersifat arsip dan hanya dapat dilihat, tidak dapat diubah lagi.',
  rows: [
    { name: 'Biji Kopi Arabica House', detail: 'Awal 20 pcs → Akhir 15 pcs', badge: '-5 pcs' },
    { name: 'Susu UHT Full Cream', detail: 'Awal 30 pcs → Akhir 18 pcs', badge: '-12 pcs' },
    { name: 'Sirup Caramel & Vanilla', detail: 'Awal 20 pcs → Akhir 10 pcs', badge: '-10 pcs' },
    { name: 'Croissant Butter (Raw)', detail: 'Awal 28 pcs → Akhir 16 pcs', badge: '-12 pcs' },
    { name: 'Bubuk Matcha Ceremonial', detail: 'Awal 22 pcs → Akhir 12 pcs', badge: '-10 pcs' },
  ],
};
