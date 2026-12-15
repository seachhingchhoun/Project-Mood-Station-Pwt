import { useState } from 'react';
import { Banknote, ChevronRight, NotebookText, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import '@fontsource-variable/plus-jakarta-sans';
import '../sales-today.css';
import { GlassNavbar } from '../components/sales-today/GlassNavbar';
import { SummaryShiftCard } from '../components/sales-today/SummaryShiftCard';
import { SUMMARY_BY_PERIOD, SUMMARY_META, SUMMARY_NOTES } from './managementSummaryData';

/** Manajemen — Ringkasan Cafe (Figma, frame 390×970). */
export function ManagementSummaryPage() {
  const [open, setOpen] = useState(false);
  const d = SUMMARY_BY_PERIOD['Hari ini'];

  return <div className="st-page">
    <div className="st-container">
      <GlassNavbar storeName={SUMMARY_META.title}
        action={<button type="button" className="st-refresh" aria-label="Muat ulang ringkasan"><RefreshCw size={18} aria-hidden /></button>} />
      <main className="st-main st-main--detail">
        <div className="st-sm-head">
          <div className="st-sm-title"><h1>{SUMMARY_META.heading}</h1><p>{SUMMARY_META.description}</p></div>
          <div className="st-period" aria-label="Periode ringkasan">
            <span className="is-on" aria-current="page">Harian</span>
            <Link to="/manajemen-ringkasan-bulanan">Bulanan</Link>
          </div>
        </div>

        <section className="st-glass st-rekap" aria-label="Rekap penjualan">
          <div className="st-rekap-head"><h2>Penjualan</h2><span>{d.dateLabel}</span></div>
          <div className="st-rekap-cards">
            <div className="st-rekap-main">
              <div><small>Total penjualan</small><b>{d.revenue}</b></div>
              <span className="st-rekap-icon"><Banknote size={18} aria-hidden /></span>
            </div>
            <div className="st-rekap-mini"><small>Komisi</small><b className="t-teal">{d.commission}</b></div>
            <div className="st-rekap-mini"><small>Laporan masuk</small><b>{d.reports}</b></div>
          </div>
          <p className="st-rekap-foot">Angka dihitung dari laporan shift yang dikirim</p>
        </section>

        <section className="st-glass st-today" aria-label="Laporan shift hari ini">
          <div className="st-today-head">
            <h2>Shift hari ini</h2>
            <Link to="/manajemen-laporan-shift" className="st-today-all">Lihat semua<ChevronRight size={14} aria-hidden /></Link>
          </div>
          <div className="st-today-list">{d.shifts.map(s => <SummaryShiftCard key={s.id} shift={s} />)}</div>
          <button type="button" className="st-notes-btn" aria-expanded={open} onClick={() => setOpen(v => !v)}>
            <span><NotebookText size={16} aria-hidden />Catatan staff hari ini</span>
            <em>{open ? 'Sembunyikan' : 'Tampilkan'}</em>
          </button>
          {open && <ul className="st-notes-list">{SUMMARY_NOTES.map(n => <li key={n}>{n}</li>)}</ul>}
        </section>
      </main>
    </div>
  </div>;
}
