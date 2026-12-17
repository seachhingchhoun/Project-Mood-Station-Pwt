import { useState } from 'react';
import { Banknote, FileDown, ListTree, Printer, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import '@fontsource-variable/plus-jakarta-sans';
import '../sales-today.css';
import { GlassNavbar } from '../components/sales-today/GlassNavbar';
import { MONTHLY_DAYS, MONTHLY_META as M } from './managementMonthlyData';

/** Manajemen — Ringkasan Bulanan (Figma, frame 390×884). */
export function ManagementMonthlyPage() {
  const [month, setMonth] = useState(M.defaultMonth);
  const [open, setOpen] = useState(false);

  return <div className="st-page">
    <div className="st-container">
      <GlassNavbar storeName={M.title}
        action={<button type="button" className="st-refresh" aria-label="Muat ulang ringkasan bulanan"><RefreshCw size={18} aria-hidden /></button>} />
      <main className="st-main st-main--detail st-main--monthly">
        <div className="st-sm-head">
          <div className="st-sm-title"><h1>{M.heading}</h1><p>{M.description}</p></div>
          <div className="st-period" aria-label="Periode ringkasan">
            <Link to="/manajemen-ringkasan-cafe">Harian</Link>
            <span className="is-on" aria-current="page">Bulanan</span>
          </div>
        </div>

        <section className="st-glass st-rekap st-mo" aria-label="Rekap bulanan">
          <div className="st-mo-head">
            <h2>Rekap bulanan</h2>
            <label><span>Bulan</span><input type="month" value={month} onChange={e => setMonth(e.target.value)} /></label>
          </div>
          <div className="st-rekap-cards">
            <div className="st-rekap-main">
              <div><small>Total penjualan</small><b>{M.revenue}</b></div>
              <span className="st-rekap-icon"><Banknote size={18} aria-hidden /></span>
            </div>
            <div className="st-rekap-mini"><small>Total komisi</small><b className="t-teal">{M.commission}</b></div>
            <div className="st-rekap-mini"><small>Hari lengkap</small><b>{M.completeDays}</b></div>
          </div>
          <p className="st-mo-note">{M.note}</p>
          <div className="st-mo-actions">
            <button type="button"><FileDown size={16} aria-hidden />Unduh CSV</button>
            <button type="button" onClick={() => window.print()}><Printer size={16} aria-hidden />Cetak PDF</button>
          </div>
          <button type="button" className="st-notes-btn st-mo-expand" aria-expanded={open} onClick={() => setOpen(v => !v)}>
            <span><ListTree size={16} aria-hidden />Lihat rincian per hari</span>
            <em>{open ? 'Tutup' : 'Buka'}</em>
          </button>
          {open && <ul className="st-mo-days">{MONTHLY_DAYS.map(d => <li key={d.date}><span>{d.date}<small>{d.reports}</small></span><b>{d.total}</b></li>)}</ul>}
        </section>
      </main>
    </div>
  </div>;
}
