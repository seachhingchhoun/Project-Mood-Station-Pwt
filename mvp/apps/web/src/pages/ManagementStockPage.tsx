import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import '@fontsource-variable/plus-jakarta-sans';
import '../sales-today.css';
import searchIcon from '../assets/sales-today/search.svg';
import { GlassNavbar } from '../components/sales-today/GlassNavbar';
import { PurchaseRow } from '../components/sales-today/PurchaseRow';
import { PURCHASE_ITEMS, STOCK_CARDS, STOCK_META, TABS, type StockTab } from './managementStockData';

/** Manajemen — Stok & Pembelian (Figma, frame 390×2088). */
export function ManagementStockPage() {
  const [tab, setTab] = useState<StockTab>('Pembelian');
  const [q, setQ] = useState('');
  const [supplier, setSupplier] = useState('');
  const [date, setDate] = useState('2026-12-15');
  const [entries, setEntries] = useState<Record<string, { qty: string; price: string }>>({});
  const set = (id: string, patch: Partial<{ qty: string; price: string }>) =>
    setEntries(e => ({ ...e, [id]: { ...{ qty: '', price: '' }, ...e[id], ...patch } }));
  const needle = q.trim().toLowerCase();
  const rows = PURCHASE_ITEMS.filter(i => !needle || i.name.toLowerCase().includes(needle));
  const filled = PURCHASE_ITEMS.filter(i => Number(entries[i.id]?.qty) > 0).length;

  return <div className="st-page">
    <div className="st-container">
      <GlassNavbar storeName={STOCK_META.title}
        action={<button type="button" className="st-refresh" aria-label="Muat ulang stok"><RefreshCw size={18} aria-hidden /></button>} />
      <main className="st-main st-main--shift">
        <div className="st-title st-title--shift">
          <div className="st-eyebrow">{STOCK_META.eyebrow}</div>
          <h1>{STOCK_META.heading}</h1>
          <p>{STOCK_META.description}</p>
        </div>

        <section className="st-glass st-stock-panel" aria-label="Stok saat ini">
          <div className="st-stock-head">
            <div><small>Posisi hari ini</small><h2>Stok saat ini</h2></div>
            <span className="st-stock-badge">{STOCK_CARDS.length} barang aktif</span>
          </div>
          <div className="st-stock-grid">
            {STOCK_CARDS.map(c => <div key={c.id} className="st-stock-card"><strong>{c.name}</strong><b>{c.value}</b><span>{c.note}</span></div>)}
          </div>
        </section>

        <div className="st-tabs" role="tablist" aria-label="Menu stok dan pembelian">
          {TABS.map(t => <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}>{t}</button>)}
        </div>

        {tab === 'Pembelian'
          ? <section className="st-glass st-buy" aria-label="Catat pembelian">
            <div className="st-buy-head">
              <div className="st-buy-title">
                <small>Barang masuk</small>
                <h2>Catat pembelian</h2>
                <p>Tambahkan stok masuk dari pembelian ke supplier.</p>
              </div>
            </div>
            <div className="st-buy-fields">
              <label><span>Tanggal pembelian</span><input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
              <label><span>Supplier (opsional)</span><input type="text" value={supplier} onChange={e => setSupplier(e.target.value)} placeholder="Nama supplier" /></label>
            </div>
            <label className="st-shift-search st-buy-search">
              <img src={searchIcon} alt="" />
              <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Cari barang untuk dibeli" aria-label="Cari barang" />
            </label>
            <p className="st-buy-hint">Isi jumlah barang, hanya barang terisi yang dicatat.</p>
            <div className="st-buy-list">
              {rows.map(i => <PurchaseRow key={i.id} item={i} qty={entries[i.id]?.qty ?? ''} onQty={v => set(i.id, { qty: v })} />)}
            </div>
            <button type="button" className="st-buy-save" disabled={filled === 0}>Simpan pembelian</button>
          </section>
          : <section className="st-glass st-buy st-buy--empty"><p>Tampilan "{tab}" belum ada di desain yang diberikan.</p></section>}
      </main>
    </div>
  </div>;
}
