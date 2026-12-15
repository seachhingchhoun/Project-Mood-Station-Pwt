export type ShiftTone = 'sent' | 'check' | 'empty';

export interface SummaryShift { id: string; name: string; staff: string; tone: ShiftTone; label: string }

export const SUMMARY_META = {
  title: 'Ringkasan Cafe',
  heading: 'Ringkasan cafe',
  description: 'Penjualan dan laporan shift hari ini.',
};

export const PERIODS = ['Hari ini', 'Kemarin'] as const;
export type Period = typeof PERIODS[number];

// Teks diperkirakan dari lebar kotak teks pada CSS Figma (isi teks tidak ikut tersalin).
export const SUMMARY_BY_PERIOD: Record<Period, { dateLabel: string; revenue: string; commission: string; reports: string; shifts: SummaryShift[] }> = {
  'Hari ini': {
    dateLabel: 'Selasa, 15 Des',
    revenue: 'Rp 820.000',
    commission: 'Rp 500',
    reports: '1 / 4 shift',
    shifts: [
      { id: 's1', name: 'Full Time - Pagi', staff: 'cee', tone: 'sent', label: 'Dikirim' },
      { id: 's2', name: 'Part Time - Siang Hari', staff: 'cee', tone: 'check', label: 'Perlu dicek' },
      { id: 's3', name: 'Full Time - Malam', staff: 'Belum ada staff', tone: 'empty', label: 'Belum masuk' },
      { id: 's4', name: 'Part Time - Malam', staff: 'Belum ada staff', tone: 'empty', label: 'Belum masuk' },
    ],
  },
  Kemarin: {
    dateLabel: 'Senin, 14 Des',
    revenue: 'Rp 715.000',
    commission: 'Rp 450',
    reports: '4 / 4 shift',
    shifts: [
      { id: 'k1', name: 'Full Time - Pagi', staff: 'cee', tone: 'sent', label: 'Dikirim' },
      { id: 'k2', name: 'Part Time - Siang Hari', staff: 'Dimas Aryo', tone: 'sent', label: 'Dikirim' },
      { id: 'k3', name: 'Full Time - Malam', staff: 'Dimas Aryo', tone: 'sent', label: 'Dikirim' },
      { id: 'k4', name: 'Part Time - Malam', staff: 'cee', tone: 'sent', label: 'Dikirim' },
    ],
  },
};

export const SUMMARY_NOTES = [
  'Stok Bubuk Matcha Uji Premium tinggal 2 pcs di rak bar.',
  'Mesin grinder bar perlu dicek sebelum shift malam.',
];
