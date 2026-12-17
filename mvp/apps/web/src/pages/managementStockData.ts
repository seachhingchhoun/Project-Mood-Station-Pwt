export interface StockCardData { id: string; name: string; value: string; note: string }

export const STOCK_META = {
  title: 'Manajemen — Stok & Pembelian',
  eyebrow: 'Kontrol inventory',
  heading: 'Stok & pembelian',
  description: 'Lihat posisi stok, catat barang masuk, dan lakukan koreksi dengan jejak perubahan yang lengkap.',
};

// Nama/angka diperkirakan dari lebar kotak teks pada CSS Figma (isi teks tidak ikut tersalin).
export const STOCK_CARDS: StockCardData[] = [
  ['Biji Kopi', '18 pcs'], ['Bubuk Matcha Ceremonial', '12 pcs'], ['Bubuk Cokelat', '10 pcs'], ['Gula Aren', '14 pcs'],
  ['Susu UHT Full Cream', '24 pcs'], ['Sirup Caramel', '8 pcs'], ['Susu Oat Barista', '10 pcs'], ['Croissant Butter', '30 pcs'],
  ['Cup Plastik 16oz', '100 pcs'], ['Paper Bag Kecil', '12 pcs'], ['Sirup Vanilla Premium', '8 pcs'], ['Lid Cup Plastik 16oz', '15 pcs'],
  ['Es Batu Kubus', '6 pcs'], ['Sedotan', '12 pcs'],
].map(([name, value], i) => ({ id: `k${i + 1}`, name, value, note: 'Stok aman' }));

/** Barang yang bisa dicatat pada form pembelian (indeks kartu stok di atas). */
export const PURCHASE_ITEMS = [0, 7, 1, 8, 2, 9, 3].map(i => STOCK_CARDS[i]);

export const TABS = ['Pembelian', 'Koreksi stok', 'Riwayat'] as const;
export type StockTab = typeof TABS[number];
