import omzetIcon from '../assets/dashboard-staff/omzet.svg';
import drafIcon from '../assets/dashboard-staff/draf.svg';
import terkirimIcon from '../assets/dashboard-staff/terkirim.svg';
import stokKeluarIcon from '../assets/inventory/stok-keluar.svg';

export const DASHBOARD_META = {
  storeName: 'MOOD STATION CAFE PURWOKERTO',
  title: 'Dashboard Staff',
  dateLabel: 'Selasa, 15 Des 2026 (08:00 – 15:00)',
};

export const DASHBOARD_SUMMARY = {
  omzet: { label: 'Omzet Hari Ini', icon: omzetIcon, value: 'Rp 820rb', caption: '34 pcs terjual' },
  stokKeluar: { label: 'Stok Keluar', icon: stokKeluarIcon, value: '28 pcs', caption: '7 barang terpakai', barPercent: 66.67 },
  draf: { label: 'List Draf', icon: drafIcon, value: '3 Draf', caption: 'Belum dikirim' },
  terkirim: { label: 'Terkirim', icon: terkirimIcon, value: '2 Laporan', caption: 'Shift hari ini' },
};

// Teks bagian bawah ditebak dari lebar teks di CSS Figma (CSS tidak memuat isi teks).
export const DRAFT_LIST = {
  title: 'Daftar Draf Tersimpan',
  hint: 'Lanjutkan atau hapus draf yang belum dikirim.',
  searchPlaceholder: 'Cari draf',
  items: [
    { id: 'd1', kind: 'sales', tag: 'Penjualan', shift: 'Shift Siang', title: 'Penjualan Shift Siang', meta: '12 menu • 34 pcs', note: 'Selisih kas belum dicek, tambahkan catatan sebelum kirim.' },
    { id: 'd2', kind: 'stock', tag: 'Stok Bahan', shift: 'Shift Siang', title: 'Stok Bahan Siang', meta: '7 barang terpakai', note: 'Stok susu dan kopi sudah terisi, sisanya belum dihitung.' },
    { id: 'd3', kind: 'sales', tag: 'Penjualan', shift: 'Shift Pagi', title: 'Penjualan Pagi (Revisi)', meta: '8 menu • 21 pcs', note: 'Revisi setelah laporan dibuka kembali oleh manajer, periksa jumlah menu.' },
  ] as { id: string; kind: 'sales' | 'stock'; tag: string; shift: string; title: string; meta: string; note: string }[],
};

export const QUICK_ACCESS = {
  title: 'Akses Cepat Staff',
  hint: 'Buka langsung form input penjualan atau stok',
  links: [
    { to: '/penjualan-hari-ini', icon: 'sales', tone: 'mint', label: 'Input Penjualan', caption: 'Catat menu terjual hari ini' },
    { to: '/inventori-bahan-stok', icon: 'stock', tone: 'teal', label: 'Input Stok Keluar', caption: 'Catat bahan dan kemasan terpakai' },
  ],
  activityTitle: 'Laporan Terkirim Hari Ini',
  activity: [
    { id: 'a1', title: 'Laporan Penjualan', time: '08:42', caption: 'Shift Pagi • Rp 410rb', status: 'Terkirim' },
    { id: 'a2', title: 'Laporan Stok Bahan', time: '09:10', caption: 'Shift Pagi • 14 barang', status: 'Terkirim' },
  ],
};
