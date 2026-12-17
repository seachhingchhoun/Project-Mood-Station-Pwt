import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, MessageSquareText } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { api } from '../api';
import type { ShiftReport } from '../types';
import { ReportDetailSection } from './sales-today/ReportDetailSection';
import type { DetailSection } from '../pages/managementShiftDetailData';
import { StatusBadge, currency, formatShiftDate } from './Ui';

const num = (value: number) => value.toLocaleString('id-ID');

/** Tampilan baca-saja laporan shift (desain Glass "Detail Laporan Shift"). Data dari API asli. */
export function ReadOnlyReport({ report, message, managerBoxes }: {
  report: ShiftReport;
  message: { type: 'error' | 'success'; text: string } | null;
  managerBoxes: ReactNode;
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isStaff = user?.role === 'STAFF';
  const [others, setOthers] = useState<ShiftReport[]>([]);
  useEffect(() => {
    if (isStaff) return; // staff tidak boleh melihat riwayat/laporan lain
    api<{ reports: ShiftReport[] }>('/shift-reports').then((result) => setOthers(result.reports)).catch(() => setOthers([]));
  }, [isStaff]);

  const sales: DetailSection = {
    title: 'Report penjualan shift', subtitle: 'Ringkasan menu terjual', badge: `${report.sales.length} menu`,
    rows: report.sales.map((line) => ({ name: line.menuNameSnapshot, sub: `${num(line.qtySold)} pcs × ${num(line.unitPriceSnapshot)}`, right: currency(line.lineSalesTotal) })),
    totalLabel: 'Total penjualan', totalValue: currency(report.totalSalesAmount),
  };
  const used = report.inventory.filter((line) => line.outgoingQty > 0);
  const units = new Set(used.map((line) => line.unitSnapshot));
  const outTotal = used.reduce((sum, line) => sum + line.outgoingQty, 0);
  const stock: DetailSection = {
    title: 'Report barang keluar', subtitle: 'Bahan terpakai selama shift ini', badge: `${used.length} item`,
    rows: used.map((line) => ({ name: line.itemNameSnapshot, sub: `Awal ${num(line.openingQty)} → Akhir ${num(line.actualEndingQty)}`, right: `-${num(line.outgoingQty)} ${line.unitSnapshot}` })),
    totalLabel: 'Total barang keluar', totalValue: units.size === 1 ? `${num(outTotal)} ${[...units][0]}` : `${used.length} barang`,
  };
  const issues = report.flags.length;
  const lockTitle = report.status === 'DRAFT' ? (report.access.canEdit ? 'Belum dikirim staff' : 'Waktu input sudah ditutup') : report.status === 'REOPENED' ? 'Menunggu perbaikan staff' : 'Laporan sudah dikunci';
  const lockText = report.status === 'DRAFT' ? report.access.message : report.status === 'REOPENED' ? `Laporan dikembalikan kepada ${report.submittedByName}.` : 'Manajemen perlu membuka kembali laporan sebelum dapat dikoreksi.';

  return <div className="st-main st-main--detail">
    <div className="st-dt-nav">
      <Link to={isStaff ? '/staff' : '/reports'} className="st-dt-back"><ArrowLeft size={16} aria-hidden />Kembali</Link>
      {!isStaff && <label className="st-dt-switch">
        <select value={report.id} onChange={(event) => navigate(`/reports/${event.target.value}`)} aria-label="Pindah ke laporan lain">
          {!others.some((item) => item.id === report.id) && <option value={report.id}>{report.shift.name}</option>}
          {others.map((item) => <option key={item.id} value={item.id}>{item.shift.name}</option>)}
        </select>
        <ChevronDown size={18} aria-hidden />
      </label>}
    </div>

    {message && <div className={`alert alert-${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>{message.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}{message.text}</div>}

    <section className="st-glass st-info">
      <div className="st-info-top">
        <div className="st-info-title">
          <small>Informasi laporan</small>
          <h1>{formatShiftDate(report.operationalDate, report.shift)}</h1>
          <p>Laporan {report.reportNo}</p>
        </div>
        <StatusBadge status={report.status} />
      </div>
      <div className="st-info-meta">
        <div><span>Shift &amp; jam kerja</span><strong>{report.shift.name}</strong><em>{report.shift.startTime}–{report.shift.endTime}</em></div>
        <div><span>Staff bertugas</span><strong>{report.needsAssignee ? 'Belum ada' : report.submittedByName}</strong><em className={issues > 0 ? 'is-warn' : 'is-ok'}>{issues > 0 ? `${issues} perlu diperiksa` : 'Semua data sesuai'}</em></div>
      </div>
    </section>

    {issues > 0 && <section className="st-glass st-note st-note--flags">
      <div className="st-note-head"><AlertTriangle size={18} aria-hidden /><h2>Data perlu diperiksa</h2></div>
      <ul>{report.flags.map((flag) => <li key={flag.id}>{flag.message}</li>)}</ul>
    </section>}

    <ReportDetailSection data={sales} />
    <ReportDetailSection data={stock} out />

    {report.shiftNote && <section className="st-glass st-note">
      <div className="st-note-head"><MessageSquareText size={18} aria-hidden /><h2>Catatan staff</h2></div>
      <p>{report.shiftNote}</p>
    </section>}

    <section className="st-glass st-note st-note--lock">
      <div className="st-note-head"><CheckCircle2 size={18} aria-hidden /><h2>{lockTitle}</h2></div>
      <p>{lockText}</p>
    </section>

    {managerBoxes}
  </div>;
}
