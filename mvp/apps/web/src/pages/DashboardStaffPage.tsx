import '@fontsource-variable/plus-jakarta-sans';
import '../sales-today.css';
import { GlassNavbar } from '../components/sales-today/GlassNavbar';
import { SummaryCard } from '../components/sales-today/SummaryCard';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ClipboardList, FileText, Package, Pencil, Search, Send, SlidersHorizontal, Trash2 } from 'lucide-react';
import { DASHBOARD_META, DASHBOARD_SUMMARY as S, DRAFT_LIST, QUICK_ACCESS } from './dashboardStaffData';

/**
 * Dashboard Staff (Figma 7:950).
 * Navbar, judul, 4 kartu ringkasan, Daftar Draf Tersimpan, Akses Cepat dan Aktivitas.
 */
export function DashboardStaffPage() {
  const [drafts, setDrafts] = useState(DRAFT_LIST.items);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'all' | 'sales' | 'stock'>('all');
  const shown = useMemo(() => drafts.filter((d) => (kind === 'all' || d.kind === kind) && `${d.title} ${d.tag} ${d.shift}`.toLowerCase().includes(q.trim().toLowerCase())), [drafts, q, kind]);
  const cycle = () => setKind((k) => (k === 'all' ? 'sales' : k === 'sales' ? 'stock' : 'all'));
  return <div className="st-page">
    <div className="st-container">
      <GlassNavbar storeName={DASHBOARD_META.storeName} />
      <main className="st-main">
        <div className="st-title">
          <h1>{DASHBOARD_META.title}</h1>
          <p>{DASHBOARD_META.dateLabel}</p>
        </div>

        <section className="st-summary-grid" aria-label="Ringkasan Dashboard Hari Ini">
          <SummaryCard compact selected label={S.omzet.label} icon={S.omzet.icon} tone="mint" color="ink" value={S.omzet.value} caption={S.omzet.caption} />
          <SummaryCard compact label={S.stokKeluar.label} icon={S.stokKeluar.icon} tone="teal" color="teal" value={S.stokKeluar.value} caption={S.stokKeluar.caption} progress={S.stokKeluar.barPercent} />
          <SummaryCard compact label={S.draf.label} icon={S.draf.icon} tone="orange" color="orange" value={S.draf.value} caption={S.draf.caption} />
          <SummaryCard compact label={S.terkirim.label} icon={S.terkirim.icon} tone="rose" color="rose" value={S.terkirim.value} caption={S.terkirim.caption} />
        </section>

        <div className="st-split">
          <section className="st-glass st-menu-section" aria-label={DRAFT_LIST.title}>
            <div className="st-dr-head">
              <div>
                <h2>{DRAFT_LIST.title}</h2>
                <p>{DRAFT_LIST.hint}</p>
              </div>
              <span className="st-dr-count">{drafts.length} Draf</span>
            </div>
            <div className="st-search-row">
              <label className="st-search">
                <Search size={18} aria-hidden="true" className="st-dr-search-ico" />
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={DRAFT_LIST.searchPlaceholder} aria-label="Cari draf" />
              </label>
              <button type="button" className="st-dr-filter" onClick={cycle} aria-label={`Filter jenis draf: ${kind === 'all' ? 'semua' : kind === 'sales' ? 'penjualan' : 'stok'}`} title={kind === 'all' ? 'Semua jenis' : kind === 'sales' ? 'Penjualan' : 'Stok'}>
                <SlidersHorizontal size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="st-dr-list">
              {shown.length === 0 && <p className="st-dr-empty">Tidak ada draf yang cocok.</p>}
              {shown.map((d) => <article className="st-dr-card" key={d.id}>
                <div className="st-dr-top">
                  <div className="st-dr-main">
                    <span className={`st-dr-ico ${d.kind === 'sales' ? 'is-mint' : 'is-teal'}`}>{d.kind === 'sales' ? <FileText size={18} /> : <Package size={18} />}</span>
                    <div className="st-dr-text">
                      <div className="st-dr-tags"><b>{d.tag}</b><span>{d.shift}</span></div>
                      <h3>{d.title}</h3>
                      <p>{d.meta}</p>
                    </div>
                  </div>
                  <span className="st-dr-badge">Draf</span>
                </div>
                <p className="st-dr-note">{d.note}</p>
                <div className="st-dr-actions">
                  <button type="button" className="st-dr-del" aria-label={`Hapus ${d.title}`} onClick={() => setDrafts((l) => l.filter((x) => x.id !== d.id))}><Trash2 size={16} /></button>
                  <div className="st-dr-act-right">
                    <Link className="st-dr-btn" to={d.kind === 'sales' ? '/penjualan-hari-ini' : '/inventori-bahan-stok'}><Pencil size={14} />Lanjutkan</Link>
                    <button type="button" className="st-dr-send" onClick={() => setDrafts((l) => l.filter((x) => x.id !== d.id))}><Send size={14} />Kirim</button>
                  </div>
                </div>
              </article>)}
            </div>
          </section>

          <section className="st-glass st-quick" aria-label={QUICK_ACCESS.title}>
            <div className="st-dr-head st-dr-head--col">
              <h2>{QUICK_ACCESS.title}</h2>
              <p>{QUICK_ACCESS.hint}</p>
            </div>
            <div className="st-quick-links">
              {QUICK_ACCESS.links.map((l) => <Link key={l.to} to={l.to} className="st-quick-link">
                <span className={`st-dr-ico ${l.tone === 'mint' ? 'is-mint' : 'is-teal'}`}>{l.icon === 'sales' ? <ClipboardList size={18} /> : <Package size={18} />}</span>
                <span className="st-quick-text"><b>{l.label}</b><small>{l.caption}</small></span>
                <ChevronRight size={18} aria-hidden="true" />
              </Link>)}
            </div>
            <div className="st-activity">
              <h3>{QUICK_ACCESS.activityTitle}</h3>
              {QUICK_ACCESS.activity.map((a) => <article key={a.id} className="st-activity-row">
                <div>
                  <p><b>{a.title}</b><span>{a.time}</span></p>
                  <small>{a.caption}</small>
                </div>
                <span className="st-activity-badge">{a.status}</span>
              </article>)}
            </div>
          </section>
        </div>
      </main>
    </div>
  </div>;
}
