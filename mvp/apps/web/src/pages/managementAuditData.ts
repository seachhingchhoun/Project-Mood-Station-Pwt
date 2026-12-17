export type AuditKind = 'Menu' | 'Stok' | 'Laporan' | 'Sistem';

export interface AuditEntry { id: string; kind: AuditKind; title: string; sub: string; time: string }

export const AUDIT_META = {
  title: 'Manajemen — Audit Log',
  eyebrow: 'Keterlacakan',
  heading: 'Audit log',
  description: 'Cari siapa yang mengubah data, tindakan yang dilakukan, dan kapan perubahan terjadi.',
  total: 45,
};

export const AUDIT_KINDS = ['Semua tindakan', 'Menu', 'Stok', 'Laporan', 'Sistem'];

// Teks diperkirakan dari lebar kotak teks pada CSS Figma (isi teks tidak ikut tersalin).
export const AUDIT_ENTRIES: AuditEntry[] = [
  { id: 'a1', kind: 'Menu', title: 'Mengubah menu Hot Cappuccino', sub: 'Master data · Harga Rp 25.000 → Rp 26.000', time: '15 Des 2026, 10.24' },
  { id: 'a2', kind: 'Menu', title: 'Mengubah status Hot Tea', sub: 'Master data · Status Aktif → Nonaktif', time: '15 Des 2026, 09.58' },
  { id: 'a3', kind: 'Laporan', title: 'Mengirim laporan Shift Pagi', sub: 'Oleh Dimas Aryo', time: '15 Des 2026, 15.02' },
  { id: 'a4', kind: 'Laporan', title: 'Mengirim laporan shift malam', sub: 'Oleh Dimas Aryo', time: '14 Des 2026, 00.05' },
  { id: 'a5', kind: 'Laporan', title: 'Menyimpan draf stok bahan', sub: 'Oleh Dimas Aryo', time: '14 Des 2026, 23.40' },
  { id: 'a6', kind: 'Stok', title: 'Menambah pembelian stok', sub: 'Oleh Admin Cafe', time: '14 Des 2026, 11.15' },
  { id: 'a7', kind: 'Stok', title: 'Koreksi stok Biji Kopi', sub: 'Oleh Admin Cafe', time: '13 Des 2026, 16.30' },
  { id: 'a8', kind: 'Sistem', title: 'Mengunci laporan shift', sub: 'Oleh Sistem', time: '13 Des 2026, 00.10' },
  { id: 'a9', kind: 'Sistem', title: 'Memulai shift pagi', sub: 'Oleh Sistem', time: '12 Des 2026, 08.00' },
];
