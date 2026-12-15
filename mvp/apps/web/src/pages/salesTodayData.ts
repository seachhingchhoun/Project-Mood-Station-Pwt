import alertIcon from '../assets/sales-today/alert.svg';
import coffeeIcon from '../assets/sales-today/coffee.svg';
import croissantIcon from '../assets/sales-today/croissant.svg';
import glassIcon from '../assets/sales-today/glass.svg';
import utensilsIcon from '../assets/sales-today/utensils.svg';

export type MenuCategoryId = 'minuman' | 'makanan';
export type IconTone = 'mint' | 'teal' | 'orange' | 'rose';

export interface SalesMenuItem {
  id: string;
  name: string;
  price: number;
  category: MenuCategoryId;
  icon: string;
  tone: IconTone;
  initialQty: number;
}

export const CATEGORIES: { id: MenuCategoryId; label: string; icon: string; tone: IconTone }[] = [
  { id: 'minuman', label: 'Minuman', icon: new URL('../assets/sales-today/cat-drink.svg', import.meta.url).href, tone: 'mint' },
  { id: 'makanan', label: 'Makanan', icon: new URL('../assets/sales-today/cat-food.svg', import.meta.url).href, tone: 'orange' },
];

export const MENU_ITEMS: SalesMenuItem[] = [
  { id: 'es-kopi-susu', name: 'Es Kopi Susu Gula Aren', price: 22000, category: 'minuman', icon: coffeeIcon, tone: 'teal', initialQty: 11 },
  { id: 'americano', name: 'Americano Dingin', price: 20000, category: 'minuman', icon: coffeeIcon, tone: 'teal', initialQty: 6 },
  { id: 'cappuccino', name: 'Cappuccino Panas', price: 25000, category: 'minuman', icon: coffeeIcon, tone: 'teal', initialQty: 4 },
  { id: 'caramel-macchiato', name: 'Caramel Macchiato', price: 28000, category: 'minuman', icon: coffeeIcon, tone: 'teal', initialQty: 0 },
  { id: 'matcha-latte', name: 'Matcha Latte Oat', price: 29000, category: 'minuman', icon: glassIcon, tone: 'mint', initialQty: 5 },
  { id: 'chocolate', name: 'Chocolate Signature', price: 26000, category: 'minuman', icon: glassIcon, tone: 'mint', initialQty: 3 },
  { id: 'lychee-tea', name: 'Lychee Tea', price: 21000, category: 'minuman', icon: glassIcon, tone: 'mint', initialQty: 0 },
  { id: 'butter-croissant', name: 'Butter Croissant', price: 24000, category: 'makanan', icon: croissantIcon, tone: 'orange', initialQty: 3 },
  { id: 'pain-au-chocolat', name: 'Pain au Chocolat', price: 27000, category: 'makanan', icon: croissantIcon, tone: 'orange', initialQty: 1 },
  { id: 'cinnamon-roll', name: 'Cinnamon Roll', price: 25000, category: 'makanan', icon: croissantIcon, tone: 'orange', initialQty: 0 },
  { id: 'nasi-ayam', name: 'Nasi Ayam Sambal Matah', price: 36000, category: 'makanan', icon: utensilsIcon, tone: 'rose', initialQty: 1 },
  { id: 'spaghetti', name: 'Spaghetti Aglio Olio', price: 38000, category: 'makanan', icon: utensilsIcon, tone: 'rose', initialQty: 0 },
];

export const SUMMARY_ICONS = {
  menu: new URL('../assets/sales-today/grid.svg', import.meta.url).href,
  check: new URL('../assets/sales-today/check.svg', import.meta.url).href,
  alert: alertIcon,
  history: new URL('../assets/sales-today/history.svg', import.meta.url).href,
};

export const SALES_META = {
  storeName: 'MOOD STATION CAFE PURWOKERTO',
  title: 'Penjualan Hari Ini',
  dateLabel: 'Selasa, 15 Des 2026  (08:00 – 15:00)',
  activeCategories: 4,
  historyReports: 12,
  historyRange: '1 bulan terakhir',
};

export const formatRupiah = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;

/** Contoh riwayat shift sebelumnya (isi baris/teks catatan = data simulasi). */
export const HISTORY_SHIFT = {
  dateLabel: 'Senin, 14 Des 2026',
  shiftLabel: 'Fulltime Malam (16.00 – 00.00)',
  rows: [
    { name: 'Es Kopi Susu Gula Aren', qty: 11, price: 22000 },
    { name: 'Cappuccino Panas', qty: 4, price: 25000 },
    { name: 'Matcha Latte Oat', qty: 5, price: 29000 },
    { name: 'Nasi Ayam Sambal Matah', qty: 3, price: 36000 },
    { name: 'Butter Croissant', qty: 5, price: 24000 },
  ],
  note: 'Laporan shift sebelumnya bersifat arsip dan hanya dapat dilihat, tidak dapat diubah lagi.',
};
