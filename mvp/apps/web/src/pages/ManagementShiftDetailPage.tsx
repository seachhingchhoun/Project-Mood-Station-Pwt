import { useState } from 'react';
import { ArrowLeft, ChevronDown, MessageSquareText, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import '@fontsource-variable/plus-jakarta-sans';
import '../sales-today.css';
import { GlassNavbar } from '../components/sales-today/GlassNavbar';
import { ReportDetailSection } from '../components/sales-today/ReportDetailSection';
import { DETAIL_REPORTS, DETAIL_TITLE, SALES_SECTION, STAFF_NOTE, STOCK_SECTION } from './managementShiftDetailData';

/** Manajemen — Detail Laporan Shift (Figma, frame 390×1254,5). */
export function ManagementShiftDetailPage() {
  const [id, setId] = useState(DETAIL_REPORTS[0].id);
  const r = DETAIL_REPORTS.find(x => x.id === id) ?? DETAIL_REPORTS[0];

  return <div className="st-page">
    <div className="st-container">
      <GlassNavbar storeName={DETAIL_TITLE}
        action={<button type="button" className="st-refresh" aria-label="Muat ulang detail"><RefreshCw size={18} aria-hidden /></button>} />
      <main className="st-main st-main--detail">
        <div className="st-dt-nav">
          <Link to="/manajemen-laporan-shift" className="st-dt-back"><ArrowLeft size={16} aria-hidden />Kembali</Link>
          <label className="st-dt-switch">
            <select value={id} onChange={e => setId(e.target.value)} aria-label="Pindah ke laporan lain">
              {DETAIL_REPORTS.map(x => <option key={x.id} value={x.id}>{x.shift}</option>)}
            </select>
            <ChevronDown size={18} aria-hidden />
          </label>
        </div>

        <section className="st-glass st-info">
          <div className="st-info-top">
            <div className="st-info-title">
              <small>Informasi laporan</small>
              <h1>{r.dateLabel}</h1>
              <p>Laporan {r.code}</p>
            </div>
            <span className="st-info-badge">{r.status}</span>
          </div>
          <div className="st-info-meta">
            <div><span>Shift &amp; jam kerja</span><strong>{r.shift}</strong><em>{r.time}</em></div>
            <div><span>Staff bertugas</span><strong>{r.staff}</strong><em className={r.issues > 0 ? 'is-warn' : 'is-ok'}>{r.issues > 0 ? `${r.issues} perlu diperiksa` : 'Semua data sesuai'}</em></div>
          </div>
        </section>

        <ReportDetailSection data={SALES_SECTION} />
        <ReportDetailSection data={STOCK_SECTION} out />

        <section className="st-glass st-note">
          <div className="st-note-head"><MessageSquareText size={18} aria-hidden /><h2>Catatan staff</h2></div>
          <p>{STAFF_NOTE}</p>
        </section>
      </main>
    </div>
  </div>;
}
