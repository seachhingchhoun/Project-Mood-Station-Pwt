import { ArrowRight, FileClock, Search, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorState, LoadingState, PageHeader, StatusBadge, currency, formatShiftDate, isAutoSubmitted } from '../components/Ui';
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

  return <div className="page-wrap reports-workspace">
    <PageHeader
      eyebrow="Riwayat operasional"
      title="Laporan shift"
      description={user?.role === 'MANAGEMENT'
        ? 'Cari laporan tertentu atau tampilkan laporan dengan data yang perlu diperiksa.'
        : 'Cari laporan shift yang pernah Anda input dan periksa rincian rekamannya.'}
    />

    <section className="report-ledger-summary" aria-label="Ringkasan laporan">
      <div><span>Semua laporan</span><strong>{reports.length}</strong><small>tersimpan</small></div>
      <div><span>Sudah tercatat</span><strong>{recordedCount}</strong><small>laporan final</small></div>
      <div className={flaggedCount ? 'summary-attention' : ''}><span>Perlu diperiksa</span><strong>{flaggedCount}</strong><small>laporan</small></div>
      <div className="summary-total"><span>Total hasil filter</span><strong>{currency(visibleTotal)}</strong><small>{filtered?.length || 0} laporan tampil</small></div>
    </section>

    <section className="panel report-ledger">
      <div className="report-search-row">
        <label className="report-search-field">
          <Search size={18} />
          <span className="sr-only">Cari laporan</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nomor, staff, menu, atau barang" />
        </label>
        <label><span>Shift</span><select value={shift} onChange={(event) => setShift(event.target.value)}><option value="">Semua shift</option>{shifts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label><span>Status</span><select value={status} onChange={(event) => setStatus(event.target.value as ReportStatus | '')}><option value="">Semua status</option><option>DRAFT</option><option>RECORDED</option><option>REOPENED</option><option>CANCELLED</option></select></label>
        <details className="report-more-filters">
          <summary><SlidersHorizontal size={16} />Filter lanjutan</summary>
          <div>
            <label><span>Perlu diperiksa</span><select value={flagged} onChange={(event) => setFlagged(event.target.value)}><option value="">Semua laporan</option><option value="yes">Ya</option><option value="no">Tidak</option></select></label>
            <label><span>Dari tanggal</span><input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
            <label><span>Sampai tanggal</span><input type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} /></label>
          </div>
        </details>
      </div>

      <div className="report-result-line">
        <span><strong>{filtered?.length || 0}</strong> dari {reports.length} laporan</span>
        {filtersActive && <button className="button-link" onClick={resetFilters}>Reset filter</button>}
      </div>

      {filtered?.length ? <div className="report-list" role="list">
        <div className="report-list-head" aria-hidden="true"><span>Laporan</span><span>Shift</span><span>Diisi oleh</span><span>Status</span><span>Periksa</span><span>Total</span><span /></div>
        {filtered.map((report) => <button className="report-list-row" role="listitem" key={report.id} onClick={() => navigate(`/reports/${report.id}`)}>
          <span className="report-identity"><strong>{report.reportNo}</strong><small>{formatShiftDate(report.operationalDate, report.shift)}{isAutoSubmitted(report) ? ' · Terkirim otomatis' : ''}</small></span>
          <span className="report-shift"><strong>{report.shift.name}</strong><small>{report.shift.startTime}–{report.shift.endTime}</small></span>
          <span className="report-submitter">{report.submittedByName}</span>
          <span className="report-status"><StatusBadge status={report.status} /></span>
          <span className={`report-flags ${report.flags.length ? 'has-flags' : ''}`}>{report.flags.length ? <TriangleAlert size={14} /> : null}{report.flags.length}</span>
          <strong className="report-amount">{currency(report.totalSalesAmount)}</strong>
          <ArrowRight className="report-open" size={16} />
        </button>)}
      </div> : <div className="empty-state"><FileClock size={24} />Tidak ada laporan yang cocok dengan filter.</div>}
    </section>
  </div>;
}
