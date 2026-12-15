import { useState } from 'react';
import { Plus } from 'lucide-react';
import '@fontsource-variable/plus-jakarta-sans';
import '../sales-today.css';
import searchIcon from '../assets/sales-today/search.svg';
import { GlassNavbar } from '../components/sales-today/GlassNavbar';
import { MasterItemCard } from '../components/sales-today/MasterItemCard';
import { MASTER_ITEMS, MASTER_META, MASTER_TABS, STATUS_FILTERS, type MasterTab } from './managementMasterData';

/** Manajemen — Master Data (Figma, frame 390×1469). */
export function ManagementMasterDataPage() {
  const [tab, setTab] = useState<MasterTab>('Menu');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(STATUS_FILTERS[0]);
  const needle = q.trim().toLowerCase();
  const rows = MASTER_ITEMS.filter(i =>
    (status === STATUS_FILTERS[0] || (status === 'Aktif') === i.active) &&
    (!needle || i.name.toLowerCase().includes(needle)));

  return <div className="st-page">
    <div className="st-container">
      <GlassNavbar storeName={MASTER_META.title}
        action={<button type="button" className="st-refresh" aria-label="Tambah data baru"><Plus size={18} aria-hidden /></button>} />
      <main className="st-main st-main--shift">
        <div className="st-title st-title--shift">
          <div className="st-eyebrow">{MASTER_META.eyebrow}</div>
          <h1>{MASTER_META.heading}</h1>
          <p>{MASTER_META.description}</p>
        </div>

        <div className="st-tabs st-tabs--fixed" role="tablist" aria-label="Kategori master data">
          {MASTER_TABS.map(t => <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}>{t}</button>)}
        </div>

        <section className="st-glass st-shift-panel" aria-label="Daftar master data">
          <div className="st-stock-head">
            <div style={{ minWidth: 114 }}><small>{tab}</small><h2>Daftar {tab.toLowerCase()}</h2></div>
            <button type="button" className="st-master-add"><Plus size={14} aria-hidden />{tab} baru</button>
          </div>
          {tab === 'Menu'
            ? <>
              <div className="st-master-filters">
                <label className="st-shift-search st-master-search">
                  <img src={searchIcon} alt="" />
                  <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Cari menu" aria-label="Cari menu" />
                </label>
                <select className="st-shift-select st-master-select" value={status} onChange={e => setStatus(e.target.value)} aria-label="Filter status">
                  {STATUS_FILTERS.map(o => <option key={o}>{o}</option>)}
                </select>
              </div>
              <div className="st-master-list">
                {rows.map(i => <MasterItemCard key={i.id} item={i} />)}
                {rows.length === 0 && <p className="st-shift-empty">Tidak ada data yang cocok.</p>}
              </div>
            </>
            : <p className="st-shift-empty">Tampilan "{tab}" belum ada di desain yang diberikan.</p>}
        </section>
      </main>
    </div>
  </div>;
}
