export interface MasterItem { id: string; name: string; sub: string; kind: 'food' | 'drink'; active: boolean }

export const MASTER_META = {
  title: 'Manajemen — Master Data',
  eyebrow: 'Pusat data operasional',
  heading: 'Master data',
  description: 'Cari dan perbarui sumber data form laporan. Snapshot laporan lama tetap tidak berubah.',
};

export const MASTER_TABS = ['Menu', 'Inventori', 'Staff', 'Shift'] as const;
export type MasterTab = typeof MASTER_TABS[number];
export const STATUS_FILTERS = ['Semua status', 'Aktif', 'Nonaktif'];

// Nama item diambil dari label tombol "Ubah …" pada CSS Figma; kategori & harga ditebak.
export const MASTER_ITEMS: MasterItem[] = ([
  ['C. Bulgogi', 'Makanan · Rice Bowl Bulgogi · Rp 28.000', 'food'],
  ['C. Spicy', 'Makanan · Rice Bowl Spicy · Rp 26.000', 'food'],
  ['Choco Mood Cheesecake', 'Dessert · Rp 32.000', 'food'],
  ['Cireng', 'Snack · Rp 15.000', 'food'],
  ['Dimsum', 'Snack · Rp 22.000', 'food'],
  ['Dimsum Plamboyan', 'Snack · Rp 25.000', 'food'],
  ['French Fries', 'Snack · Rp 18.000', 'food'],
  ['Hot Cappuccino', 'Minuman Panas · Rp 25.000', 'drink'],
  ['Hot Hazelnut', 'Minuman Panas · Rp 27.000', 'drink'],
  ['Hot Tea', 'Minuman Panas · Rp 12.000', 'drink'],
  ['Iced Almond Latte', 'Minuman Dingin · Rp 28.000', 'drink'],
  ['Iced Americano', 'Minuman Dingin · Rp 20.000', 'drink'],
  ['Iced Blue Senata', 'Minuman Dingin · Blue Senata Soda · Rp 24.000', 'drink'],
  ['Iced Cappuccino', 'Minuman Dingin · Rp 26.000', 'drink'],
] as const).map(([name, sub, kind], i) => ({ id: `m${i + 1}`, name, sub, kind, active: true }));
