import { store } from './dataStore.js';
import { accessForReport, findEndedShifts } from './shiftAccess.js';

const ONE_DAY = 86_400_000;
let queue: Promise<void> = Promise.resolve();

/**
 * Mengirim laporan setiap shift yang sudah berakhir: draft dikirim dengan isi terakhirnya, dan shift yang
 * tidak dibuka siapa pun mendapat laporan kosong. Koreksi setelah itu dilakukan lewat "buka kembali" oleh Management.
 */
export function closeEndedShifts(now = new Date(), lookbackDays = 1) {
  // Dijalankan bergantian agar satu shift tidak diproses dua kali oleh permintaan yang bersamaan.
  queue = queue.then(() => closeAll(now, lookbackDays));
  return queue;
}

async function closeAll(now: Date, lookbackDays: number) {
  const since = new Date(Math.max(store.autoSubmitSince.getTime(), now.getTime() - lookbackDays * ONE_DAY));
  const drafts = store.reports.filter((report) => report.status === 'DRAFT').flatMap((report) => {
    const access = accessForReport(store.shifts, report.shiftId, report.operationalDate, now);
    return access.state === 'EXPIRED' ? [{ shiftId: report.shiftId, operationalDate: report.operationalDate, endsAt: new Date(access.endsAt) }] : [];
  });
  const unopened = findEndedShifts(store.activeShifts, since, now).filter((shift) => !findReport(shift));
  // Dari shift terlama, agar stok awal shift berikutnya mengikuti laporan sebelumnya.
  const ended = [...drafts, ...unopened].sort((a, b) => a.endsAt.getTime() - b.endsAt.getTime());
  for (const shift of ended) {
    try {
      const report = findReport(shift) ?? await store.createDraft(store.systemUserId, shift.shiftId, shift.operationalDate);
      if (report.status === 'DRAFT') await store.submit(report, true);
    } catch (error) {
      console.error(`Laporan shift ${shift.shiftId} tanggal ${shift.operationalDate} gagal dikirim otomatis:`, error);
    }
  }
}

const findReport = ({ shiftId, operationalDate }: { shiftId: number; operationalDate: string }) =>
  store.reports.find((report) => report.shiftId === shiftId && report.operationalDate === operationalDate && report.status !== 'CANCELLED');
