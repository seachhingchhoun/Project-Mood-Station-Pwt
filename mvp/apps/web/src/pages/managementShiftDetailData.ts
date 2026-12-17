export interface DetailReport {
  id: string;
  code: string;
  dateLabel: string;
  shift: string;
  time: string;
  staff: string;
  issues: number;
  status: string;
}

export interface DetailRow { name: string; sub: string; right: string }
export interface DetailSection { title: string; subtitle: string; badge: string; rows: DetailRow[]; totalLabel: string; totalValue: string }

export const DETAIL_TITLE = 'Detail Laporan Shift';

// Teks yang terbaca langsung dari CSS Figma: "Full Time - Pagi", "08:00–17:00", "cee",
// "1 perlu diperiksa", judul section, dan teks catatan. Sisanya ditebak dari lebar kotak teks.
export const DETAIL_REPORTS: DetailReport[] = [
  { id: 'd1', code: 'LS-0142', dateLabel: '15 Desember 2026', shift: 'Full Time - Pagi', time: '08:00–17:00', staff: 'cee', issues: 1, status: 'Dikirim' },
  { id: 'd2', code: 'LS-0141', dateLabel: '14 Desember 2026', shift: 'Full Time - Malam', time: '16:00–00:00', staff: 'Dimas Aryo', issues: 0, status: 'Dikirim' },
  { id: 'd3', code: 'LS-0140', dateLabel: '13 Desember 2026', shift: 'Full Time - Siang', time: '12:00–20:00', staff: 'cee', issues: 2, status: 'Dikirim' },
];

export const SALES_SECTION: DetailSection = {
  title: 'Report penjualan',
  subtitle: 'Ringkasan menu terjual',
  badge: 'Final',
  rows: [
    { name: 'Kopi Susu Aren', sub: '11 pcs × 22.000', right: 'Rp 242.000' },
    { name: 'Americano Dingin', sub: '4 pcs × 20.000', right: 'Rp 80.000' },
    { name: 'Matcha Latte Oat', sub: '3 pcs × 29.000', right: 'Rp 87.000' },
  ],
  totalLabel: 'Total penjualan',
  totalValue: 'Rp 409.000',
};

export const STOCK_SECTION: DetailSection = {
  title: 'Report barang keluar',
  subtitle: 'Bahan terpakai selama shift ini',
  badge: '4 item',
  rows: [
    { name: 'Biji Kopi Arabica', sub: 'Awal 18 → Akhir 13', right: '-5 pcs' },
    { name: 'Susu UHT Full Cream', sub: 'Awal 24 → Akhir 16', right: '-8 pcs' },
    { name: 'Sirup Caramel & Vanilla', sub: 'Awal 18 → Akhir 8', right: '-10 pcs' },
    { name: 'Croissant Butter (Raw)', sub: 'Awal 30 → Akhir 25', right: '-5 pcs' },
  ],
  totalLabel: 'Total barang keluar',
  totalValue: '28 pcs',
};

export const STAFF_NOTE = 'Stok Bubuk Matcha Uji Premium tinggal 2 pcs di rak bar. Sudah ditandai untuk dicek pembelian sebelum shift malam ramai.';
