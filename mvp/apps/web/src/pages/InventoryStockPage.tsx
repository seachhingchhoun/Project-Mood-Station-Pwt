import { useMemo, useState } from 'react';
import '@fontsource-variable/plus-jakarta-sans';
import '../sales-today.css';
import '../inventory-stock.css';
import filterIcon from '../assets/sales-today/filter.svg';
import searchIcon from '../assets/sales-today/search.svg';
import { GlassNavbar } from '../components/sales-today/GlassNavbar';
import { InventoryCategoryCard } from '../components/sales-today/InventoryCategoryCard';
import { HistoryPanel } from '../components/sales-today/HistoryPanel';
import { HistoryReportList } from '../components/sales-today/HistoryReportList';
import { InventoryReportCard } from '../components/sales-today/InventoryReportCard';
import { SummaryCard } from '../components/sales-today/SummaryCard';
import { INVENTORY_CATEGORIES, INVENTORY_HISTORY, INVENTORY_HISTORY_DETAIL, INVENTORY_ITEMS, INVENTORY_META, LOW_STOCK_THRESHOLD, SUMMARY_ICONS } from './inventoryStockData';

export function InventoryStockPage({ usedOnly = false, lowOnly = false, history = false, detail = false }: { usedOnly?: boolean; lowOnly?: boolean; history?: boolean; detail?: boolean } = {}) {
  const [used, setUsed] = useState<Record<string, number>>(() => Object.fromEntries(INVENTORY_ITEMS.map((i) => [i.id, i.initialUsed])));
  const [query, setQuery] = useState('');

  const stats = useMemo(() => {
    const rows = INVENTORY_ITEMS.map((item) => ({ item, used: used[item.id] ?? 0 })).filter((r) => r.used > 0);
    return {
      rows,
      totalPcs: rows.reduce((s, r) => s + r.used, 0),
      lowStock: INVENTORY_ITEMS.filter((i) => i.openingStock - (used[i.id] ?? 0) <= LOW_STOCK_THRESHOLD).length,
    };
  }, [used]);

  const needle = query.trim().toLowerCase();
  const visible = INVENTORY_ITEMS.filter((i) => (!usedOnly || i.initialUsed > 0) && (!lowOnly || i.openingStock - i.initialUsed <= LOW_STOCK_THRESHOLD) && (!needle || i.name.toLowerCase().includes(needle)));
  const setUsedQty = (id: string, qty: number) => setUsed((u) => ({ ...u, [id]: qty }));

  return <div className="st-page">
    <div className="st-container">
      <GlassNavbar storeName={INVENTORY_META.storeName} />
      <main className="st-main">
        <div className="st-title">
          <h1>{INVENTORY_META.title}</h1>
          <p>{INVENTORY_META.dateLabel}</p>
        </div>

        <section className="st-summary-grid" aria-label="Ringkasan Inventori Hari Ini">
          <SummaryCard label="Semua Barang" icon={SUMMARY_ICONS.all} tone="mint" color="ink" value={`${INVENTORY_ITEMS.length} Barang`} caption={`${INVENTORY_CATEGORIES.length} kategori`} selected={!usedOnly && !lowOnly && !history && !detail} />
          <SummaryCard label="Stok Keluar" icon={SUMMARY_ICONS.used} tone="teal" color="teal" value={`${stats.totalPcs} pcs`} caption={`${stats.rows.length} barang terpakai`} progress={INVENTORY_META.usedBarPercent} selected={usedOnly} />
          <SummaryCard label="Stok Menipis" icon={SUMMARY_ICONS.low} tone="orange" color="orange" value={`${stats.lowStock} Barang`} caption="Perlu restok segera" selected={lowOnly} />
          <SummaryCard label="Riwayat" icon={SUMMARY_ICONS.history} tone="rose" color="rose" value={`${INVENTORY_META.historyReports} Laporan`} caption={INVENTORY_META.historyRange} selected={history || detail} />
        </section>

        <div className="st-split">
          <section className="st-glass st-menu-section">
            <div className="st-search-row">
              <div className="st-search">
                <img src={searchIcon} alt="" width={18} height={18} />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Cari nama barang atau laporan" placeholder="Cari barang atau laporan (contoh: Biji Kopi, 14 Des)..." />
              </div>
              <button type="button" className="st-round-btn st-round-btn-40" aria-label="Pilih kategori barang" aria-haspopup="listbox">
                <img src={filterIcon} alt="" width={18} height={18} />
              </button>
            </div>
            <div className="st-filter-head">
              <h2>{detail ? 'Riwayat Laporan' : history ? 'Riwayat Inventori 1 Bulan' : lowOnly ? 'Stok Menipis Hari Ini' : usedOnly ? 'Stok Keluar Hari Ini' : 'Semua Barang'}</h2>
              <span className="st-badge">{detail ? '1 bulan terakhir' : history ? `${INVENTORY_HISTORY.length} laporan` : `${visible.length} barang`}</span>
            </div>
            {detail ? <HistoryPanel backTo="/riwayat-inventori" {...INVENTORY_HISTORY_DETAIL} /> : history ? <HistoryReportList entries={INVENTORY_HISTORY} /> : <div className="st-menu-list">
              {INVENTORY_CATEGORIES.map((c) => {
                const items = visible.filter((i) => i.category === c.id);
                return items.length ? <InventoryCategoryCard key={c.id} label={c.label} icon={c.icon} itemIcon={c.itemIcon} tone={c.tone} items={items} used={used} onUsedChange={setUsedQty} /> : null;
              })}
            </div>}
          </section>

          <InventoryReportCard rows={stats.rows} totalPcs={stats.totalPcs} />
        </div>
      </main>
    </div>
  </div>;
}
