import { ArrowRight, Download, Printer, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { ForecastPanel } from '../components/ForecastPanel';
import { StatusBadge, currency, formatDate, formatShiftDate, isAutoSubmitted, shiftLabel } from '../components/Ui';
import type { DailyRecap, MonthlyRecap, Shift, ShiftReport } from '../types';

interface ManagementData {
  today: DailyRecap;
  todayShifts: { id: number; name: string; report: ShiftReport | null }[];
  flaggedReportCount: number;
  attentionReports: { id: number; operationalDate: string; shiftName: string; shift: Shift; flagCount: number }[];
}
interface RecapData { selectedMonth: string; daily: DailyRecap[]; monthly: MonthlyRecap[]; selected: MonthlyRecap }

export function ManagementDashboard() {
  const [period, setPeriod] = useState<'day' | 'month'>('day');
  const [data, setData] = useState<ManagementData | null>(null);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const load = useCallback(() => api<ManagementData>('/dashboard/management').then((value) => { setData(value); setError(''); }).catch((reason) => setError(reason.message)), []);
  useEffect(() => { document.title = 'Ringkasan cafe | Mood Station'; void load(); }, [load]);
  return <div className="page-wrap simple-dashboard manager-home">
    <header className="simple-page-heading"><div><h1>Ringkasan cafe</h1><p>{period === 'day' ? 'Penjualan dan laporan shift hari ini.' : 'Rekap penjualan dalam satu bulan.'}</p></div><button type="button" className="icon-button" aria-label="Muat ulang ringkasan" onClick={() => { setRefreshVersion((value) => value + 1); if (period === 'day') void load(); }}><RefreshCw size={18} /></button></header>
    <div className="period-switch" role="group" aria-label="Periode ringkasan"><button type="button" data-period="day" aria-pressed={period === 'day'} onClick={() => setPeriod('day')}>Hari ini</button><button type="button" data-period="month" aria-pressed={period === 'month'} onClick={() => setPeriod('month')}>Bulanan</button></div>
    {period === 'month' ? <MonthlySummary refreshVersion={refreshVersion} /> : !data ? error ? <div className="dashboard-load-error" role="alert"><p>Ringkasan belum berhasil dimuat. {error}</p><button type="button" className="button button-secondary" onClick={() => void load()}>Coba lagi</button></div> : <div className="dashboard-loading" role="status">Memuat ringkasan hari ini…</div> : <>
      {error && <div className="alert alert-error" role="alert">Pembaruan gagal. Data sebelumnya masih ditampilkan. Tekan Muat ulang untuk mencoba lagi.</div>}
      <section className="daily-summary panel" aria-labelledby="daily-heading">
        <div className="simple-section-heading"><h2 id="daily-heading">{formatDate(data.today.operationalDate)}</h2><span>{data.today.isComplete ? 'Rekap lengkap' : 'Rekap sementara'}</span></div>
        <div className="simple-totals"><div className="lead-total"><span>Total penjualan</span><strong>{currency(data.today.totalSalesAmount)}</strong></div><div><span>Komisi</span><strong>{currency(data.today.totalCommissionAmount)}</strong></div><div><span>Laporan masuk</span><strong>{data.today.recordedShiftCount} / {data.today.requiredShiftCount} shift</strong></div></div>
        <p className="summary-footnote">{data.today.isComplete ? 'Semua laporan shift sudah masuk.' : 'Total bertambah setelah laporan shift dikirim.'}</p>
      </section>
      <section className="daily-shifts panel"><div className="simple-section-heading"><h2>Laporan shift</h2><Link to="/reports">Lihat riwayat <ArrowRight size={16} /></Link></div>
        <div className="simple-shift-list">{data.todayShifts.map(({ id, name, report }) => <div className="simple-shift-row" key={id}><div><strong>{shiftLabel(name)}</strong><small>{report ? `${report.submittedByName}${isAutoSubmitted(report) ? ' · Terkirim otomatis, perlu diperiksa' : ''}` : 'Belum ada laporan'}</small></div>{report ? <><StatusBadge status={report.status} /><Link to={`/reports/${report.id}`} aria-label={`Buka laporan ${shiftLabel(name)}`}>Buka <ArrowRight size={16} /></Link></> : <span className="pending-shift">Belum masuk</span>}</div>)}</div>
      </section>
      {data.flaggedReportCount > 0 && <details className="simple-disclosure attention-disclosure"><summary>{data.flaggedReportCount} laporan memiliki catatan <span>Lihat rincian</span></summary><p>Catatan otomatis, termasuk perbedaan stok. Laporan tetap tercatat.</p><div className="attention-report-list">{data.attentionReports.map((report) => <Link key={report.id} to={`/reports/${report.id}`}><span><strong>{shiftLabel(report.shiftName)} · {formatShiftDate(report.operationalDate, report.shift)}</strong><small>{report.flagCount} catatan</small></span><ArrowRight size={18} /></Link>)}</div>{data.flaggedReportCount > data.attentionReports.length && <Link className="dashboard-history-link" to="/reports">Lihat seluruh laporan <ArrowRight size={16} /></Link>}</details>}
    </>}
    <ForecastPanel refreshVersion={refreshVersion} />
  </div>;
}

function MonthlySummary({ refreshVersion }: { refreshVersion: number }) {
  const initialMonth = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
  const [month, setMonth] = useState(initialMonth);
  const [recap, setRecap] = useState<RecapData | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const breakdown = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    let wasOpen = false;
    const before = () => { if (breakdown.current) { wasOpen = breakdown.current.open; breakdown.current.open = true; } };
    const after = () => { if (breakdown.current) breakdown.current.open = wasOpen; };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => { window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after); };
  }, []);
  useEffect(() => {
    let active = true;
    setError(''); setRecap(null);
    api<RecapData>(`/recaps?month=${month}`).then((value) => { if (active) setRecap(value); }).catch((reason) => { if (active) setError(reason.message); });
    return () => { active = false; };
  }, [month, attempt, refreshVersion]);
  const exportCsv = () => {
    if (!recap) return;
    const rows = [['Tanggal', 'Shift tercatat', 'Shift wajib', 'Jumlah terjual', 'Penjualan', 'Komisi', 'Catatan'], ...recap.daily.map((item) => [item.operationalDate, item.recordedShiftCount, item.requiredShiftCount, item.totalQtySold, item.totalSalesAmount, item.totalCommissionAmount, item.flagCount])];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `rekap-mood-station-${month}.csv`; link.click(); URL.revokeObjectURL(url);
  };
  return <section className="monthly-recap simple-monthly panel">
    <p className="print-period">Periode: {month}</p>
    <div className="simple-section-heading monthly-tools"><h2>Rekap bulanan</h2><label>Bulan<input type="month" value={month} onChange={(event) => { if (/^\d{4}-\d{2}$/.test(event.target.value)) setMonth(event.target.value); }} /></label></div>
    {error ? <div role="alert"><p>Rekap bulan ini belum dapat dimuat. {error}</p><button className="button button-secondary" type="button" onClick={() => setAttempt((value) => value + 1)}>Coba lagi</button></div> : !recap ? <p role="status">Memuat rekap bulanan…</p> : <>
      <div className="simple-totals"><div className="lead-total"><span>Total penjualan</span><strong>{currency(recap.selected.totalSalesAmount)}</strong></div><div><span>Total komisi</span><strong>{currency(recap.selected.totalCommissionAmount)}</strong></div><div><span>Hari lengkap</span><strong>{recap.selected.completeDayCount} / {recap.selected.operationalDayCount}</strong></div></div>
      <p className="summary-footnote">Hari lengkap berarti semua laporan shift sudah masuk, termasuk yang terkirim otomatis.</p>
      <div className="monthly-export"><button type="button" className="button button-secondary" onClick={exportCsv}><Download size={17} />Unduh CSV</button><button type="button" className="button button-secondary" onClick={() => window.print()}><Printer size={17} />Cetak / PDF</button></div>
      <details ref={breakdown} className="simple-disclosure daily-breakdown"><summary>Lihat rincian per hari <span>{recap.daily.length} hari</span></summary>{recap.daily.length ? <div className="table-wrap recap-table"><table><thead><tr><th>Tanggal</th><th>Shift masuk</th><th className="align-right">Penjualan</th><th className="align-right">Komisi</th></tr></thead><tbody>{recap.daily.map((item) => <tr key={item.operationalDate}><td>{formatDate(item.operationalDate)}</td><td>{item.recordedShiftCount}/{item.requiredShiftCount}</td><td className="align-right">{currency(item.totalSalesAmount)}</td><td className="align-right">{currency(item.totalCommissionAmount)}</td></tr>)}</tbody></table></div> : <p>Belum ada laporan pada bulan ini. Pilih bulan lain atau tunggu laporan staff.</p>}</details>
    </>}
  </section>;
}
