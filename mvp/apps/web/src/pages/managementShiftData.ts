export type ShiftStatus = 'Dikirim' | 'Perlu Dicek';

export interface ShiftReport {
  id: string;
  title: string;
  dateLabel: string;
  status: ShiftStatus;
  staff: string;
  timeLabel: string;
  total: string;
  code: string;
  /** Jumlah data yang perlu diperiksa (0 = tidak ada). */
  issues: number;
}

export const SHIFT_META = {
  title: 'Manajemen — Laporan Shift',
  eyebrow: 'Riwayat Operasional',
  heading: 'Laporan shift',
  description: 'Cari laporan tertentu atau tampilkan laporan dengan data yang perlu diperiksa.',
};

// Teks/angka diturunkan dari lebar kotak teks pada CSS Figma (isi teks tidak ada di CSS).
export const SHIFT_SUMMARY = {
  total: { label: 'Total Laporan', value: '5', caption: 'Laporan' },
  sent: { label: 'Sudah Dikirim', value: '3', caption: '1 bulan' },
  check: { label: 'Perlu Dicek', value: '3', caption: 'Laporan' },
  revenue: { label: 'Total Omzet', value: 'Rp 1.215.000', caption: 'Semua shift' },
};

export const SHIFT_OPTIONS = ['Semua shift', 'Fulltime Malam', 'Shift Pagi', 'Shift Siang'];
export const STATUS_OPTIONS = ['Semua status', 'Dikirim', 'Perlu Dicek'];

export const SHIFT_REPORTS: ShiftReport[] = [
  { id: 's1', title: 'Fulltime Malam', dateLabel: '14 Des 2026', status: 'Perlu Dicek', staff: 'Rina Pratama', timeLabel: '16.00 – 00.00 WIB', total: 'Rp 715.000', code: '#LS-0142', issues: 0 },
  { id: 's2', title: 'Shift Pagi', dateLabel: '14 Des 2026', status: 'Dikirim', staff: 'Dimas Aryo', timeLabel: '08.00 – 15.00 WIB', total: 'Rp 820.000', code: '#LS-0141', issues: 1 },
  { id: 's3', title: 'Fulltime Siang', dateLabel: '13 Des 2026', status: 'Perlu Dicek', staff: 'Rina Pratama', timeLabel: '12.00 – 20.00 WIB', total: 'Rp 598.000', code: '#LS-0140', issues: 0 },
  { id: 's4', title: 'Fulltime Malam Weekend', dateLabel: '13 Des 2026', status: 'Dikirim', staff: 'Dimas Aryo', timeLabel: 'Disubmit 14 Des · 00.05 WIB', total: 'Rp 1.215.000', code: '#LS-0139', issues: 1 },
  { id: 's5', title: 'Shift Pagi Revisi Data', dateLabel: '12 Des 2026', status: 'Dikirim', staff: 'Rina Pratama', timeLabel: 'Disubmit 12 Des · 15.10 WIB', total: 'Rp 0', code: '#LS-0138', issues: 2 },
];
