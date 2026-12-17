import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import '@fontsource-variable/plus-jakarta-sans';
import '../sales-today.css';
import searchIcon from '../assets/sales-today/search.svg';
import filterIcon from '../assets/sales-today/filter.svg';
import { GlassNavbar } from '../components/sales-today/GlassNavbar';
import { ShiftReportCard } from '../components/sales-today/ShiftReportCard';
import { SHIFT_META, SHIFT_OPTIONS, SHIFT_REPORTS, SHIFT_SUMMARY as S, STATUS_OPTIONS } from './managementShiftData';

/** Manajemen — Laporan Shift (Figma, frame 390×1421). */
export function ManagementShiftReportsPage() {
  const [q, setQ] = useState('');
  const [shift, setShift] = useState(SHIFT_OPTIONS[0]);
  const [status, setStatus] = useState(STATUS_OPTIONS[0]);
  const [onlyIssues, setOnlyIssues] = useState(false);
  const needle = q.trim().toLowerCase();
  const rows = SHIFT_REPORTS.filter(r =>
    (shift === SHIFT_OPTIONS[0] || r.title.startsWith(shift)) &&
    (status === STATUS_OPTIONS[0] || r.status === status) &&
    (!onlyIssues || r.issues > 0) &&
    (!needle || `${r.title} ${r.dateLabel} ${r.staff} ${r.code}`.toLowerCase().includes(needle)));

  return <div className="st-page">
    <div className="st-container">
      <GlassNavbar storeName={SHIFT_META.title}
        action={<button type="button" className="st-refresh" aria-label="Muat ulang laporan"><RefreshCw size={18} aria-hidden /></button>} />
      <main className="st-main st-main--shift">
        <div className="st-title st-title--shift">
          <div className="st-eyebrow">{SHIFT_META.eyebrow}</div>
          <h1>{SHIFT_META.heading}</h1>
          <p>{SHIFT_META.description}</p>
        </div>

        <section className="st-shift-stats" aria-label="Ringkasan laporan shift">
          <div className="st-glass st-shift-stat"><span>{S.total.label}</span><b>{S.total.value}</b><small>{S.total.caption}</small></div>
          <div className="st-glass st-shift-stat t-teal"><span>{S.sent.label}</span><b>{S.sent.value}</b><small>{S.sent.caption}</small></div>
          <div className="st-glass st-shift-stat t-rose"><span>{S.check.label}</span><b>{S.check.value}</b><small>{S.check.caption}</small></div>
          <div className="st-glass st-shift-stat is-wide"><span>{S.revenue.label}</span><b>{S.revenue.value}</b><small>{S.revenue.caption}</small></div>
        </section>

        <section className="st-glass st-shift-panel" aria-label="Daftar laporan shift">
          <label className="st-shift-search">
            <img src={searchIcon} alt="" />
            <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Cari tanggal, shift, atau staff" aria-label="Cari laporan" />
          </label>
          <div className="st-shift-selects">
            <select className="st-shift-select" value={shift} onChange={e => setShift(e.target.value)} aria-label="Filter shift">
              {SHIFT_OPTIONS.map(o => <option key={o}>{o}</option>)}
            </select>
            <select className="st-shift-select" value={status} onChange={e => setStatus(e.target.value)} aria-label="Filter status">
              {STATUS_OPTIONS.map(o => <option key={o}>{o}</option>)}
            </select>
          </div>
          <div className="st-shift-bar">
            <span>{rows.length} laporan</span>
            <button type="button" className="st-shift-chip" aria-pressed={onlyIssues} onClick={() => setOnlyIssues(v => !v)}>
              <img src={filterIcon} alt="" />Perlu diperiksa
            </button>
          </div>
          <div className="st-shift-list">
            {rows.map(r => <ShiftReportCard key={r.id} report={r} />)}
            {rows.length === 0 && <p className="st-shift-empty">Tidak ada laporan yang cocok.</p>}
          </div>
        </section>
      </main>
    </div>
  </div>;
}
