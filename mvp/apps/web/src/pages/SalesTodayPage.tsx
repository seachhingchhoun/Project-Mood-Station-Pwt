import { useMemo, useState } from 'react';
import '@fontsource-variable/plus-jakarta-sans';
import '../sales-today.css';
import filterIcon from '../assets/sales-today/filter.svg';
import searchIcon from '../assets/sales-today/search.svg';
import { GlassNavbar } from '../components/sales-today/GlassNavbar';
import { MenuCategoryCard } from '../components/sales-today/MenuCategoryCard';
import { SoldReportCard } from '../components/sales-today/SoldReportCard';
import { HistoryPanel } from '../components/sales-today/HistoryPanel';
import { SummaryCard } from '../components/sales-today/SummaryCard';
import { CATEGORIES, HISTORY_SHIFT, MENU_ITEMS, SALES_META, SUMMARY_ICONS } from './salesTodayData';

export function SalesTodayPage({ soldOnly = false, unsoldOnly = false, history = false }: { soldOnly?: boolean; unsoldOnly?: boolean; history?: boolean } = {}) {
  const [quantities, setQuantities] = useState<Record<string, number>>(() => Object.fromEntries(MENU_ITEMS.map((m) => [m.id, m.initialQty])));
  const [query, setQuery] = useState('');

  const stats = useMemo(() => {
    const rows = MENU_ITEMS.map((item) => ({ item, qty: quantities[item.id] ?? 0 })).filter((r) => r.qty > 0);
    return {
      rows,
      soldMenus: rows.length,
      totalPcs: rows.reduce((s, r) => s + r.qty, 0),
      totalRevenue: rows.reduce((s, r) => s + r.qty * r.item.price, 0),
    };
  }, [quantities]);

  const needle = query.trim().toLowerCase();
  const visible = MENU_ITEMS.filter((m) => (!soldOnly || m.initialQty > 0) && (!unsoldOnly || m.initialQty === 0) && (!needle || m.name.toLowerCase().includes(needle)));
  const setQty = (id: string, qty: number) => setQuantities((q) => ({ ...q, [id]: qty }));

  return <div className="st-page">
    <div className="st-container">
      <GlassNavbar storeName={SALES_META.storeName} />
      <main className="st-main">
        <div className="st-title">
          <h1>{SALES_META.title}</h1>
          <p>{SALES_META.dateLabel}</p>
        </div>

        <section className="st-summary-grid" aria-label="Ringkasan Penjualan Hari Ini">
          <SummaryCard label="Semua Menu" icon={SUMMARY_ICONS.menu} tone="mint" color="ink" value={`${MENU_ITEMS.length} Menu`} caption={`${SALES_META.activeCategories} kategori aktif`} selected={!history && !soldOnly && !unsoldOnly} />
          <SummaryCard label="Terjual" icon={SUMMARY_ICONS.check} tone="teal" color="teal" value={`${stats.totalPcs} Item`} caption={`${stats.soldMenus} menu terjual`} progress={(stats.soldMenus / MENU_ITEMS.length) * 100} selected={soldOnly} />
          <SummaryCard label="Belum Terjual" icon={SUMMARY_ICONS.alert} tone="orange" color="orange" value={`${MENU_ITEMS.length - stats.soldMenus} Menu`} caption="Belum ada transaksi" selected={unsoldOnly} />
          <SummaryCard label="Riwayat" icon={SUMMARY_ICONS.history} tone="rose" color="rose" value={`${SALES_META.historyReports} Laporan`} caption={SALES_META.historyRange} selected={history} />
        </section>

        <div className="st-split">
          <section className="st-glass st-menu-section">
            <div className="st-search-row">
              <div className="st-search">
                <img src={searchIcon} alt="" width={18} height={18} />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Cari nama menu atau laporan" placeholder="Cari menu atau laporan (contoh: Kopi Susu, 14 Des)..." />
              </div>
              <button type="button" className="st-round-btn st-round-btn-40" aria-label="Pilih kategori menu" aria-haspopup="listbox">
                <img src={filterIcon} alt="" width={18} height={18} />
              </button>
            </div>
            <div className="st-filter-head">
              <h2>{history ? 'Riwayat Laporan' : soldOnly ? 'Menu Terjual Hari Ini' : unsoldOnly ? 'Menu Belum Terjual' : 'Daftar Menu'}</h2>
              <span className="st-badge">{history ? '1 bulan terakhir' : `${visible.length} item`}</span>
            </div>
            {history ? <HistoryPanel backTo="/penjualan-hari-ini" {...HISTORY_SHIFT} /> : <div className="st-menu-list">
              {CATEGORIES.map((c) => {
                const items = visible.filter((m) => m.category === c.id);
                return items.length ? <MenuCategoryCard key={c.id} label={c.label} icon={c.icon} tone={c.tone} items={items} quantities={quantities} onQtyChange={setQty} /> : null;
              })}
            </div>}
          </section>

          <SoldReportCard rows={stats.rows} totalPcs={stats.totalPcs} totalRevenue={stats.totalRevenue} />
        </div>
      </main>
    </div>
  </div>;
}
