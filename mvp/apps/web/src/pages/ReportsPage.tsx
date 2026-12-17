import { ArrowRight, FileClock, Search, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorState, LoadingState, StatusBadge, currency, formatShiftDate, isAutoSubmitted } from '../components/Ui';
import type { ReportStatus, ShiftReport } from '../types';

export function ReportsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [reports, setReports] = useState<ShiftReport[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [shift, setShift] = useState('');
  const [status, setStatus] = useState<ReportStatus | ''>('');
  const [flagged, setFlagged] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  useEffect(() => {
    api<{ reports: ShiftReport[] }>('/shift-reports')
      .then((result) => { setReports(result.reports); setError(''); })
      .catch((reason) => setError(reason instanceof Error ? reason.message : 'Riwayat laporan gagal dimuat.'));
  }, []);

  const filtered = useMemo(() => reports?.filter((report) => {
    const haystack = [report.reportNo, report.shift.name, report.operationalDate, report.submittedByName, report.status,
      ...report.sales.map((line) => line.menuNameSnapshot), ...report.inventory.map((line) => line.itemNameSnapshot),
      ...report.flags.map((item) => `${item.type} ${item.message}`)].join(' ').toLowerCase();
    return haystack.includes(query.trim().toLowerCase()) && (!shift || String(report.shiftId) === shift) && (!status || report.status === status)
      && (!flagged || (flagged === 'yes' ? report.flags.length > 0 : report.flags.length === 0))
      && (!from || report.operationalDate >= from) && (!to || report.operationalDate <= to);
  }), [reports, query, shift, status, flagged, from, to]);

  if (!reports) return error ? <ErrorState message={error} onRetry={() => window.location.reload()} /> : <LoadingState label="Memuat riwayat laporan…" />;

  const shifts = [...new Map(reports.map((report) => [report.shiftId, report.shift])).values()].sort((a, b) => a.id - b.id);
  const flaggedCount = reports.filter((report) => report.flags.length > 0).length;
  const recordedCount = reports.filter((report) => report.status === 'RECORDED').length;
  const visibleTotal = filtered?.reduce((sum, report) => sum + report.totalSalesAmount, 0) || 0;
  const filtersActive = Boolean(query || shift || status || flagged || from || to);
  const resetFilters = () => { setQuery(''); setShift(''); setStatus(''); setFlagged(''); setFrom(''); setTo(''); };

  const issueOnly = flagged === 'yes';
  return <div className="st-main st-main--shift reports-workspace">
    <div className="st-title st-title--shift">
      <div className="st-eyebrow">Riwayat operasional</div>
      <h1>Laporan shift</h1>
      <p>{user?.role === 'MANAGEMENT'
        ? 'Cari laporan tertentu atau tampilkan laporan dengan data yang perlu diperiksa.'
        : 'Cari laporan shift yang pernah Anda input dan periksa rincian rekamannya.'}</p>
    </div>

    <section className="st-shift-stats" aria-label="Ringkasan laporan">
      <div className="st-glass st-shift-stat"><span>Semua laporan</span><b>{reports.length}</b><small>tersimpan</small></div>
      <div className="st-glass st-shift-stat t-teal"><span>Sudah tercatat</span><b>{recordedCount}</b><small>laporan final</small></div>
      <div className="st-glass st-shift-stat t-rose"><span>Perlu diperiksa</span><b>{flaggedCount}</b><small>laporan</small></div>
      <div className="st-glass st-shift-stat is-wide"><span>Total hasil filter</span><b>{currency(visibleTotal)}</b><small>{filtered?.length || 0} laporan tampil</small></div>
    </section>

    <section className="st-glass st-shift-panel" aria-label="Daftar laporan shift">
      <label className="st-shift-search">
        <Search size={18} aria-hidden />
        <span className="sr-only">Cari laporan</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nomor, staff, menu, atau barang" />
      </label>
      <div className="st-shift-selects">
        <select className="st-shift-select" aria-label="Filter shift" value={shift} onChange={(event) => setShift(event.target.value)}><option value="">Semua shift</option>{shifts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <select className="st-shift-select" aria-label="Filter status" value={status} onChange={(event) => setStatus(event.target.value as ReportStatus | '')}>
          <option value="">Semua status</option><option value="DRAFT">Belum dikirim</option><option value="RECORDED">Tercatat</option><option value="REOPENED">Perlu diperbaiki</option><option value="CANCELLED">Dibatalkan</option>
        </select>
      </div>
      <div className="st-shift-selects st-shift-dates">
        <label><span>Dari</span><input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label><span>Sampai</span><input type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} /></label>
      </div>
      <div className="st-shift-bar">
        <span>{filtered?.length || 0} dari {reports.length} laporan</span>
        <button type="button" className="st-shift-chip" aria-pressed={issueOnly} onClick={() => setFlagged(issueOnly ? '' : 'yes')}><SlidersHorizontal size={14} aria-hidden />Perlu diperiksa</button>
      </div>
      {filtersActive && <button type="button" className="st-shift-reset" onClick={resetFilters}>Reset filter</button>}

      <div className="st-shift-list">
        {filtered?.map((report) => <article key={report.id} className={`st-shift-card is-link${report.flags.length ? ' has-issue' : ''}`} role="link" tabIndex={0}
          onClick={() => navigate(`/reports/${report.id}`)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigate(`/reports/${report.id}`); } }}>
          <div className="st-shift-top">
            <div className="st-shift-head"><h3>{report.reportNo}</h3><p>{formatShiftDate(report.operationalDate, report.shift)}{isAutoSubmitted(report) ? ' · Terkirim otomatis' : ''}</p></div>
            <StatusBadge status={report.status} />
          </div>
          <div className="st-shift-mid">
            <div className="st-shift-who"><strong>{report.shift.name}</strong><span>{report.shift.startTime}–{report.shift.endTime} • {report.submittedByName}</span></div>
            <b className="st-shift-total">{currency(report.totalSalesAmount)}</b>
          </div>
          <div className="st-shift-foot">
            {report.flags.length
              ? <span className="st-shift-issue"><TriangleAlert size={12} aria-hidden />Periksa: {report.flags.length}</span>
              : <span className="st-shift-code">Periksa: 0</span>}
            <span className="st-shift-detail">Detail<ArrowRight size={14} aria-hidden /></span>
          </div>
        </article>)}
        {!filtered?.length && <p className="st-shift-empty"><FileClock size={20} aria-hidden /> Tidak ada laporan yang cocok dengan filter.</p>}
      </div>
    </section>
  </div>;
}
