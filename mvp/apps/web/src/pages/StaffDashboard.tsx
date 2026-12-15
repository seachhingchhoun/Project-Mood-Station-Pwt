import { AlertTriangle, ArrowRight, CheckCircle2, Clock3, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorState, LoadingState, StatusBadge, formatDate, formatDateTime, formatShiftDate, formatTime, shiftLabel } from '../components/Ui';
import type { Shift, ShiftAccess, ShiftReport } from '../types';

interface ShiftAvailability extends Shift { access: ShiftAccess; report: ShiftReport | null }
interface MissedReport { shift: Shift; access: ShiftAccess; reportId: number | null }
interface StaffData { serverNow: string; contextOperationalDate: string; availableShifts: ShiftAvailability[]; missedReports: MissedReport[]; recentReports: ShiftReport[] }

export function StaffDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<StaffData | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api<StaffData>('/dashboard/staff').then((value) => { setData(value); setError(''); }).catch((reason) => setError(`${reason.message} Tekan Muat ulang untuk mencoba lagi.`)), []);
  useEffect(() => { document.title = 'Shift saya | Mood Station'; void load(); }, [load]);
  if (!data) return error ? <ErrorState message={error} onRetry={() => void load()} /> : <LoadingState label="Menyiapkan shift…" />;

  // During overlapping grace/active windows, unfinished work that this staff owns comes first.
  const focus = data.availableShifts.find((item) => item.report && item.report.submittedBy === user?.id && ['DRAFT', 'REOPENED'].includes(item.report.status) && item.access.canEdit && !item.access.isLate)
    ?? data.availableShifts.find((item) => item.access.state === 'GRACE' && !item.report)
    // Pagi dan Malam tumpang tindih pukul 16.00–17.00: dahulukan shift sendiri, lalu yang belum punya laporan.
    ?? data.availableShifts.find((item) => item.access.isCurrentShift && item.report?.submittedBy === user?.id)
    ?? data.availableShifts.find((item) => item.access.isCurrentShift && !item.report)
    ?? data.availableShifts.find((item) => item.access.isCurrentShift)
    ?? data.availableShifts[0];
  const otherShifts = data.availableShifts.filter((item) => item.id !== focus?.id);
  const otherCanStart = otherShifts.some((item) => !item.report && item.access.canCreate && !item.access.isLate);
  const corrections = data.recentReports.filter((report) => report.status === 'REOPENED' && report.id !== focus?.report?.id);
  const otherOwner = Boolean(focus?.report && focus.report.submittedBy !== user?.id);
  const recorded = focus?.report?.status === 'RECORDED';
  const locked = !focus || otherOwner || (!focus.report && !focus.access.canCreate) || (focus.report?.status === 'DRAFT' && !focus.access.canEdit);
  const openReport = async (reportId: number | null | undefined, shiftId: number, operationalDate: string) => {
    if (busy) return;
    if (reportId) return navigate(`/reports/${reportId}`);
    setBusy(true); setError('');
    try {
      const result = await api<{ report: ShiftReport }>('/shift-reports', { method: 'POST', body: JSON.stringify({ shiftId, operationalDate }) });
      navigate(`/reports/${result.report.id}`);
    } catch (reason) { setError(`${reason instanceof Error ? reason.message : 'Laporan belum dapat dibuka.'} Muat ulang status shift lalu coba lagi.`); }
    finally { setBusy(false); }
  };
  const openShift = (item: ShiftAvailability) => openReport(item.report?.id, item.id, item.access.operationalDate);

  return <div className="page-wrap simple-dashboard staff-home">
    <header className="simple-page-heading"><div><h1>Shift saya</h1><p>{focus ? formatShiftDate(focus.access.operationalDate, focus) : formatDate(data.contextOperationalDate)}</p></div><button className="icon-button" type="button" aria-label="Muat ulang status shift" onClick={() => void load()}><RefreshCw size={18} /></button></header>
    {error && <div className="alert alert-error" role="alert">{error}</div>}
    {focus ? <section className="shift-task panel" aria-labelledby="shift-task-title">
      <div className="shift-task-heading"><h2 id="shift-task-title">{shiftLabel(focus.name)}</h2><span className="shift-task-state">{recorded ? <><CheckCircle2 size={17} /> Sudah dikirim</> : focus.access.state === 'GRACE' ? 'Segera lengkapi' : focus.access.state === 'ACTIVE' ? 'Sedang berlangsung' : focus.access.isLate ? 'Terlewat' : 'Belum dapat diisi'}</span></div>
      <p className="shift-task-hours"><Clock3 size={18} />{focus.startTime}–{focus.endTime} WIB</p>
      <p>{otherOwner ? `Laporan ditangani ${focus.report?.submittedByName}. Cukup satu perwakilan staff untuk shift ini.` : recorded ? 'Laporan sudah masuk ke rekap manajemen.' : locked ? focus.access.message : 'Isi penjualan dan periksa stok, lalu kirim laporan di akhir shift.'}</p>
      {!locked && <button type="button" className="button button-primary" disabled={busy} onClick={() => void openShift(focus)}>{busy ? 'Membuka…' : recorded ? 'Lihat laporan' : focus.report ? 'Lanjutkan laporan' : 'Mulai laporan'}<ArrowRight size={18} /></button>}
      {!recorded && !otherOwner && !locked && <small>{focus.access.canSubmit ? focus.access.isLate ? `Bisa dikirim terlambat sampai ${formatDateTime(focus.access.lateUntil)} WIB.` : `Kirim sebelum ${formatTime(focus.access.closesAt)} WIB.` : `Bisa dikirim mulai ${formatTime(focus.access.submitOpensAt)} WIB.`}</small>}
    </section> : <p className="empty-state">Jadwal shift belum tersedia. Hubungi manajemen.</p>}
    {data.missedReports.length > 0 && <section className="missed-reports panel" aria-labelledby="missed-reports-title">
      <h2 id="missed-reports-title"><AlertTriangle size={18} /> Laporan terlewat</h2>
      <p>Masih bisa diisi sampai 24 jam setelah batas normal. Alasan keterlambatan wajib ditulis.</p>
      <div className="simple-shift-list">{data.missedReports.map(({ shift, access, reportId }) => <div className="simple-shift-row" key={`${access.operationalDate}-${shift.id}`}>
        <div><strong>{shiftLabel(shift.name)} · {formatShiftDate(access.operationalDate, shift)}</strong><small>{reportId ? 'Draft belum dikirim. ' : ''}Bisa diisi sampai {formatDateTime(access.lateUntil)} WIB</small></div>
        <button type="button" className="button button-secondary" disabled={busy} aria-label={`Isi terlambat ${shiftLabel(shift.name)} ${formatShiftDate(access.operationalDate, shift)}`} onClick={() => void openReport(reportId, shift.id, access.operationalDate)}>Isi terlambat</button>
      </div>)}</div>
    </section>}
    {corrections.length > 0 && <section className="staff-corrections panel"><h2>Laporan perlu diperbaiki</h2>{corrections.map((report) => <Link key={report.id} to={`/reports/${report.id}`}>{shiftLabel(report.shift.name)} · {formatShiftDate(report.operationalDate, report.shift)}<ArrowRight size={17} /></Link>)}</section>}
    <details key={String(otherCanStart)} className="simple-disclosure shift-schedule" open={otherCanStart}><summary>Lihat jadwal shift lainnya</summary><div className="simple-shift-list">{otherShifts.map((item) => <div className="simple-shift-row" key={item.id}><div><strong>{shiftLabel(item.name)}</strong><small>{item.startTime}–{item.endTime} WIB</small></div><span>{item.report ? <StatusBadge status={item.report.status} /> : item.access.state === 'UPCOMING' ? 'Belum dimulai' : item.access.isLate ? 'Terlewat' : item.access.canCreate ? 'Bisa diisi' : 'Sudah ditutup'}</span>{item.report?.submittedBy === user?.id || (!item.report && item.access.canCreate && !item.access.isLate) ? <button type="button" className="text-button" disabled={busy} onClick={() => void openShift(item)}>Buka <ArrowRight size={16} /></button> : null}</div>)}</div></details>
    <Link className="dashboard-history-link" to="/reports">Lihat riwayat laporan saya <ArrowRight size={18} /></Link>
  </div>;
}
