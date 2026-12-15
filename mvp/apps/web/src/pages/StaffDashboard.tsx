import { AlertTriangle, ArrowRight, CheckCircle2, Clock3, FileText, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorState, LoadingState, StatusBadge, formatDate, formatShiftDate, formatTime, isAutoSubmitted, shiftLabel } from '../components/Ui';
import type { Shift, ShiftAccess, ShiftReport } from '../types';

interface ShiftAvailability extends Shift { access: ShiftAccess; report: ShiftReport | null }
interface StaffData { serverNow: string; contextOperationalDate: string; availableShifts: ShiftAvailability[]; recentReports: ShiftReport[] }

const ONE_DAY = 86_400_000;

export function StaffDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<StaffData | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api<StaffData>('/dashboard/staff').then((value) => { setData(value); setError(''); }).catch((reason) => setError(`${reason.message} Tekan Muat ulang untuk mencoba lagi.`)), []);
  useEffect(() => { document.title = 'Shift saya | Mood Station'; void load(); }, [load]);
  const go = params.get('go');
  // Menu "Penjualan"/"Inventori": langsung buka laporan shift yang sedang dikerjakan.
  useEffect(() => {
    if (!go || !data) return;
    const target = data.availableShifts.find((item) => item.report && item.report.submittedBy === user?.id && ['DRAFT', 'REOPENED'].includes(item.report.status) && item.access.canEdit)
      ?? data.availableShifts.find((item) => item.access.isCurrentShift && item.report?.submittedBy === user?.id)
      ?? data.availableShifts.find((item) => item.access.isCurrentShift && !item.report && item.access.canCreate);
    const suffix = go === 'inventory' ? '?tab=inventory' : '';
    if (!target) { setParams({}, { replace: true }); setError('Belum ada shift yang dapat diisi sekarang.'); return; }
    if (target.report) { navigate(`/reports/${target.report.id}${suffix}`, { replace: true }); return; }
    api<{ report: ShiftReport }>('/shift-reports', { method: 'POST', body: JSON.stringify({ shiftId: target.id, operationalDate: target.access.operationalDate }) })
      .then((result) => navigate(`/reports/${result.report.id}${suffix}`, { replace: true }))
      .catch((reason) => { setParams({}, { replace: true }); setError(reason instanceof Error ? reason.message : 'Laporan belum dapat dibuka.'); });
  }, [go, data, user?.id, navigate, setParams]);
  if (!data) return error ? <ErrorState message={error} onRetry={() => void load()} /> : <LoadingState label="Menyiapkan shift…" />;

  // Laporan milik staff ini yang belum selesai selalu didahulukan.
  const focus = data.availableShifts.find((item) => item.report && item.report.submittedBy === user?.id && ['DRAFT', 'REOPENED'].includes(item.report.status) && item.access.canEdit)
    // Pagi dan Malam tumpang tindih pukul 16.00–17.00: dahulukan shift sendiri, lalu yang belum punya laporan.
    ?? data.availableShifts.find((item) => item.access.isCurrentShift && item.report?.submittedBy === user?.id)
    ?? data.availableShifts.find((item) => item.access.isCurrentShift && !item.report)
    ?? data.availableShifts.find((item) => item.access.isCurrentShift)
    ?? data.availableShifts[0];
  const otherShifts = data.availableShifts.filter((item) => item.id !== focus?.id);
  const otherCanStart = otherShifts.some((item) => !item.report && item.access.canCreate);
  const drafts = data.recentReports.filter((report) => ['DRAFT', 'REOPENED'].includes(report.status));
  const autoSubmitted = data.recentReports.filter((report) => isAutoSubmitted(report) && Date.parse(data.serverNow) - Date.parse(report.access.endsAt) < ONE_DAY);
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
      <div className="shift-task-heading"><h2 id="shift-task-title">{shiftLabel(focus.name)}</h2><span className="shift-task-state">{recorded ? <><CheckCircle2 size={17} /> Sudah dikirim</> : focus.access.state === 'ACTIVE' ? 'Sedang berlangsung' : focus.access.state === 'EXPIRED' ? 'Sudah berakhir' : 'Belum dapat diisi'}</span></div>
      <p className="shift-task-hours"><Clock3 size={18} />{focus.startTime}–{focus.endTime} WIB</p>
      <p>{otherOwner ? `Laporan ditangani ${focus.report?.submittedByName}. Cukup satu perwakilan staff untuk shift ini.` : recorded ? 'Laporan sudah masuk ke rekap manajemen.' : locked ? focus.access.message : 'Isi penjualan dan periksa stok, lalu kirim laporan di akhir shift.'}</p>
      {!locked && <button type="button" className="button button-primary" disabled={busy} onClick={() => void openShift(focus)}>{busy ? 'Membuka…' : recorded ? 'Lihat laporan' : focus.report ? 'Lanjutkan laporan' : 'Mulai laporan'}<ArrowRight size={18} /></button>}
      {!recorded && !otherOwner && !locked && <small>{focus.access.canSubmit ? `Kirim sebelum ${formatTime(focus.access.endsAt)} WIB. Setelah itu laporan terkirim otomatis.` : `Bisa dikirim mulai ${formatTime(focus.access.submitOpensAt)} WIB, dan terkirim otomatis pukul ${formatTime(focus.access.endsAt)} WIB.`}</small>}
    </section> : <p className="empty-state">Jadwal shift belum tersedia. Hubungi manajemen.</p>}
    {autoSubmitted.length > 0 && <section className="auto-submitted panel" aria-labelledby="auto-submitted-title">
      <h2 id="auto-submitted-title"><AlertTriangle size={18} /> Terkirim otomatis</h2>
      <p>Shift berakhir sebelum laporan dikirim, jadi isi terakhir yang tersimpan sudah masuk ke manajemen. Jika ada yang kurang, minta manajemen membuka kembali laporannya.</p>
      <div className="simple-shift-list">{autoSubmitted.map((report) => <div className="simple-shift-row" key={report.id}>
        <div><strong>{shiftLabel(report.shift.name)} · {formatShiftDate(report.operationalDate, report.shift)}</strong><small>{report.totals.totalQty} item terjual tercatat</small></div>
        <Link to={`/reports/${report.id}`} aria-label={`Lihat laporan ${shiftLabel(report.shift.name)} ${formatShiftDate(report.operationalDate, report.shift)}`}>Lihat <ArrowRight size={16} /></Link>
      </div>)}</div>
    </section>}
    {drafts.length > 0 && <section className="staff-drafts" aria-labelledby="staff-drafts-title">
      <div className="st-dr-head"><div><h2 id="staff-drafts-title">Daftar Draf Tersimpan</h2><p>Lanjutkan laporan yang belum dikirim atau perlu diperbaiki.</p></div><span className="st-dr-count">{drafts.length} Draf</span></div>
      <div className="st-dr-list">{drafts.map((report) => <article className="st-dr-card" key={report.id}>
        <div className="st-dr-top">
          <div className="st-dr-main">
            <span className="st-dr-ico is-mint"><FileText size={18} /></span>
            <div className="st-dr-text">
              <div className="st-dr-tags"><b>{report.reportNo}</b><span>{report.submittedByName}</span></div>
              <h3>{shiftLabel(report.shift.name)} · {formatShiftDate(report.operationalDate, report.shift)}</h3>
              <p>{report.totals.totalQty} item terjual</p>
            </div>
          </div>
          <span className="st-dr-badge">{report.status === 'REOPENED' ? 'Perbaiki' : 'Draf'}</span>
        </div>
        {report.shiftNote && <p className="st-dr-note">{report.shiftNote}</p>}
        <div className="st-dr-actions"><span />
          <Link className="st-dr-send" to={`/reports/${report.id}`}><ArrowRight size={14} />Lanjutkan</Link>
        </div>
      </article>)}</div>
    </section>}
    <details key={String(otherCanStart)} className="simple-disclosure shift-schedule" open={otherCanStart}><summary>Lihat jadwal shift lainnya</summary><div className="simple-shift-list">{otherShifts.map((item) => <div className="simple-shift-row" key={item.id}><div><strong>{shiftLabel(item.name)}</strong><small>{item.startTime}–{item.endTime} WIB</small></div><span>{item.report ? <StatusBadge status={item.report.status} /> : item.access.state === 'UPCOMING' ? 'Belum dimulai' : item.access.canCreate ? 'Bisa diisi' : 'Sudah ditutup'}</span>{item.report?.submittedBy === user?.id || (!item.report && item.access.canCreate) ? <button type="button" className="text-button" disabled={busy} onClick={() => void openShift(item)}>Buka <ArrowRight size={16} /></button> : null}</div>)}</div></details>
  </div>;
}
