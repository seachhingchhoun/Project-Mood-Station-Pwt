import {
  AlertTriangle, ArrowLeft, Check, CheckCircle2, ChevronRight, ClipboardList, Clock3,
  Minus, Package, Plus, Save, Search, Send, ShoppingBag, UserRoundCog,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { SummaryCard } from '../components/sales-today/SummaryCard';
import { SUMMARY_ICONS } from './salesTodayData';
import '../sales-today.css';
import catDrinkIcon from '../assets/sales-today/cat-drink.svg';
import catFoodIcon from '../assets/sales-today/cat-food.svg';
import coffeeIcon from '../assets/sales-today/coffee.svg';
import croissantIcon from '../assets/sales-today/croissant.svg';
import filterIcon from '../assets/sales-today/filter.svg';
import searchIcon from '../assets/sales-today/search.svg';
import minusIcon from '../assets/sales-today/minus.svg';
import plusIcon from '../assets/sales-today/plus.svg';
import saveIcon from '../assets/sales-today/save.svg';
import sendIcon from '../assets/sales-today/send.svg';
import { api } from '../api';
import { useAuth } from '../auth';
import { ReadOnlyReport } from '../components/ReadOnlyReport';
import { ErrorState, LoadingState, StatusBadge, currency, formatShiftDate, formatTime, isAutoSubmitted, shiftLabel } from '../components/Ui';
import { applyOutgoing, emptyInventoryFilters, formatQty, roundQty } from '../components/InventoryChecklist';
import { blockInvalidQuantityKey, quantityInputMode, quantityStep } from '../quantity';
import type { InventoryLine, MenuItem, ShiftAccess, ShiftReport, User } from '../types';
import { MOBILE_QUERY, useMediaQuery } from '../useMediaQuery';

interface Bootstrap { menus: MenuItem[]; inventoryItems: { id: number; category: string }[] }
type EntryTab = 'sales' | 'inventory';
type EntryFilter = 'all' | 'sold' | 'zero';
type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

interface LocalReportDraft {
  salesQty: Record<number, number>;
  inventory: InventoryLine[];
  note: string;
  /** Versi laporan di server saat draft lokal ini dibuat; draft dari versi lama diabaikan. */
  baseUpdatedAt?: string;
  touchedSales: number[];
  touchedInventory: number[];
  differentInventory?: number[];
  savedAt: string;
}

export function ShiftReportPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const [report, setReport] = useState<ShiftReport | null>(null);
  const [master, setMaster] = useState<Bootstrap | null>(null);
  const [salesQty, setSalesQty] = useState<Record<number, number>>({});
  const [inventory, setInventory] = useState<InventoryLine[]>([]);
  const [note, setNote] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTabState] = useState<EntryTab>(searchParams.get('tab') === 'inventory' ? 'inventory' : 'sales');
  const setTab = (next: EntryTab) => { setTabState(next); setSearchParams(next === 'inventory' ? { tab: 'inventory' } : {}, { replace: true }); };
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [reopenReason, setReopenReason] = useState('');
  const [reopenAssignee, setReopenAssignee] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [inventoryFilters, setInventoryFilters] = useState(emptyInventoryFilters);
  const [query, setQuery] = useState('');
  const [salesFilter, setSalesFilter] = useState<EntryFilter>('all');
  const [salesCategory, setSalesCategory] = useState('Semua');
  const [stockView, setStockView] = useState<'all' | 'used' | 'low'>('all');
  const [touchedSales, setTouchedSales] = useState<Set<number>>(new Set());
  const [touchedInventory, setTouchedInventory] = useState<Set<number>>(new Set());
  const [activeSalesId, setActiveSalesId] = useState<number | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const revisionRef = useRef(0);
  const baseUpdatedAtRef = useRef('');
  const salesInputRefs = useRef(new Map<number, HTMLInputElement>());

  useEffect(() => {
    Promise.all([api<{ report: ShiftReport }>(`/shift-reports/${id}`), api<Bootstrap>('/bootstrap')])
      .then(([reportResult, masterResult]) => {
        const serverReport = reportResult.report;
        const editable = user?.role === 'STAFF' && ['DRAFT', 'REOPENED'].includes(serverReport.status);
        const storedDraft = editable ? readLocalDraft(serverReport.id) : null;
        // Draft lokal yang sudah didahului perubahan di server (misalnya oleh staff pengganti) tidak boleh menimpanya.
        const localDraft = storedDraft?.baseUpdatedAt === serverReport.updatedAt ? storedDraft : null;
        baseUpdatedAtRef.current = serverReport.updatedAt;
        setReport(serverReport);
        setMaster(masterResult);
        setSalesCategory('Semua');
        setInventory(localDraft?.inventory || serverReport.inventory);
        setNote(localDraft?.note ?? serverReport.shiftNote ?? '');
        const zeroSales = Object.fromEntries(masterResult.menus.map((menu) => [menu.id, 0]));
        const serverSales = Object.fromEntries(serverReport.sales.map((line) => [line.menuItemId, line.qtySold]));
        setSalesQty({ ...zeroSales, ...serverSales, ...(localDraft?.salesQty || {}) });
        setTouchedSales(new Set(masterResult.menus.map((menu) => menu.id)));
        setTouchedInventory(new Set(serverReport.inventory.map((line) => line.inventoryItemId)));
        // A restored local draft may not have reached the server before a refresh.
        setSaveState(localDraft ? 'dirty' : 'idle');
        setHydrated(true);
      }).catch((reason) => setMessage({ type: 'error', text: reason.message }));
  }, [id, user?.role, reloadKey]);

  useEffect(() => {
    if (report) document.title = `${report.reportNo} | Mood Station`;
  }, [report]);

  const readOnly = user?.role !== 'STAFF' || !['DRAFT', 'REOPENED'].includes(report?.status || '') || (report?.status === 'DRAFT' && !report.access.canEdit);
  const canSubmit = report?.status === 'REOPENED' || Boolean(report?.access.canSubmit);

  /** Memperbarui jendela waktu tanpa menyentuh isian, kecuali laporan sudah terkirim otomatis karena shift berakhir. */
  const refreshAccess = useCallback(async () => {
    try {
      const result = await api<{ report: ShiftReport }>(`/shift-reports/${id}`);
      if (!['DRAFT', 'REOPENED'].includes(result.report.status)) {
        localStorage.removeItem(localDraftKey(result.report.id));
        setReloadKey((value) => value + 1);
        if (isAutoSubmitted(result.report)) setMessage({ type: 'success', text: 'Shift berakhir. Laporan terkirim otomatis dengan isi terakhir yang tersimpan. Hubungi manajemen jika ada yang perlu diperbaiki.' });
        return;
      }
      setReport((current) => current && current.id === result.report.id ? { ...current, access: result.report.access } : current);
    } catch { /* Status waktu dicoba lagi pada pergantian berikutnya. */ }
  }, [id]);

  // Tombol kirim harus aktif sendiri ketika jendela kirim dibuka, tanpa memuat ulang halaman.
  const accessClock = report?.status === 'DRAFT' ? report.access : null;
  useEffect(() => {
    if (!accessClock) return;
    const delay = nextAccessChange(accessClock);
    const timer = delay === null ? undefined : window.setTimeout(() => void refreshAccess(), delay);
    const onVisible = () => { if (document.visibilityState === 'visible') void refreshAccess(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [accessClock, refreshAccess]);
  const totals = useMemo(() => master?.menus.reduce((result, menu) => {
    const qty = salesQty[menu.id] || 0;
    return { qty: result.qty + qty, sales: result.sales + qty * menu.price, commission: result.commission + qty * menu.commissionPerUnit };
  }, { qty: 0, sales: 0, commission: 0 }) || { qty: 0, sales: 0, commission: 0 }, [master, salesQty]);
  const pendingSales = 0;
  const payload = useMemo(() => master ? buildPayload(master, salesQty, inventory, note) : null, [master, salesQty, inventory, note]);

  useEffect(() => {
    if (!hydrated || !report || !master || readOnly) return;
    const timer = window.setTimeout(() => {
      const draft: LocalReportDraft = {
        salesQty, inventory, note, baseUpdatedAt: baseUpdatedAtRef.current,
        touchedSales: [...touchedSales], touchedInventory: [...touchedInventory],
        savedAt: new Date().toISOString(),
      };
      localStorage.setItem(localDraftKey(report.id), JSON.stringify(draft));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [hydrated, report, master, readOnly, salesQty, inventory, note, touchedSales, touchedInventory, saveState]);

  useEffect(() => {
    if (!hydrated || !report || !payload || readOnly || saveState !== 'dirty') return;
    const revision = revisionRef.current;
    const timer = window.setTimeout(async () => {
      setSaveState('saving');
      try {
        const result = await api<{ report: ShiftReport; message: string }>(`/shift-reports/${report.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        baseUpdatedAtRef.current = result.report.updatedAt;
        rebaseLocalDraft(report.id, result.report.updatedAt);
        if (revisionRef.current === revision) {
          setReport(result.report);
          setInventory(result.report.inventory);
          setSaveState('saved');
        }
      } catch {
        if (revisionRef.current === revision) setSaveState('error');
        void refreshAccess();
      }
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [hydrated, report, payload, readOnly, saveState, touchedSales, touchedInventory, refreshAccess]);

  if (!report || !master) return message?.type === 'error' ? <ErrorState message={message.text} onRetry={() => window.location.reload()} /> : <LoadingState label="Membuka laporan shift…" />;

  const markDirty = () => {
    revisionRef.current += 1;
    setSaveState('dirty');
  };

  const save = async () => {
    if (!payload) return null;
    setSaving(true); setSaveState('saving'); setMessage(null);
    const revision = revisionRef.current;
    try {
      const result = await api<{ report: ShiftReport; message: string }>(`/shift-reports/${report.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      baseUpdatedAtRef.current = result.report.updatedAt;
      rebaseLocalDraft(report.id, result.report.updatedAt);
      if (revisionRef.current === revision) {
        setReport(result.report); setInventory(result.report.inventory); setSaveState('saved');
      }
      setMessage({ type: 'success', text: result.message });
      return result.report;
    } catch (reason) {
      setSaveState('error');
      setMessage({ type: 'error', text: reason instanceof Error ? reason.message : 'Draft gagal disimpan.' });
      void refreshAccess();
      return null;
    } finally { setSaving(false); }
  };

  const submit = async () => {
    if (!canSubmit) {
      setMessage({ type: 'error', text: report.access.message });
      return;
    }
    if (totals.qty === 0 && !note.trim()) {
      setTab('sales');
      setMessage({ type: 'error', text: 'Tambahkan catatan shift karena tidak ada penjualan.' });
      window.setTimeout(() => document.getElementById('shift-note')?.focus(), 0);
      return;
    }
    const saved = await save(); if (!saved) return;
    setSaving(true);
    try {
      const result = await api<{ report: ShiftReport; message: string }>(`/shift-reports/${report.id}/submit`, { method: 'POST' });
      setReport(result.report); setInventory(result.report.inventory); setMessage({ type: 'success', text: result.message });
      localStorage.removeItem(localDraftKey(report.id));
    } catch (reason) {
      setMessage({ type: 'error', text: reason instanceof Error ? reason.message : 'Laporan gagal dikirim.' });
      void refreshAccess();
    } finally { setSaving(false); }
  };

  const reopen = async () => {
    if (reopenReason.trim().length < 10) {
      setMessage({ type: 'error', text: 'Jelaskan alasan perbaikan minimal 10 karakter.' });
      document.getElementById('reopen-reason')?.focus();
      return;
    }
    if (report.needsAssignee && !reopenAssignee) {
      setMessage({ type: 'error', text: 'Pilih staff yang akan mengisi laporan ini.' });
      document.getElementById('reopen-staff')?.focus();
      return;
    }
    setSaving(true); setMessage(null);
    try {
      const result = await api<{ report: ShiftReport; message: string }>(`/shift-reports/${report.id}/reopen`, { method: 'POST', body: JSON.stringify({ reason: reopenReason, ...(reopenAssignee ? { assigneeId: Number(reopenAssignee) } : {}) }) });
      setReport(result.report); setMessage({ type: 'success', text: result.message }); setReopenReason(''); setReopenAssignee('');
    } catch (reason) {
      setMessage({ type: 'error', text: reason instanceof Error ? reason.message : 'Laporan gagal dibuka kembali.' });
    } finally { setSaving(false); }
  };

  const cancelDraft = async () => {
    if (cancelReason.trim().length < 10) {
      setMessage({ type: 'error', text: 'Jelaskan alasan pembatalan minimal 10 karakter.' });
      document.getElementById('cancel-reason')?.focus();
      return;
    }
    setSaving(true); setMessage(null);
    try {
      const result = await api<{ report: ShiftReport; message: string }>(`/shift-reports/${report.id}/cancel`, { method: 'POST', body: JSON.stringify({ reason: cancelReason }) });
      setReport(result.report); setMessage({ type: 'success', text: result.message }); setCancelReason('');
      localStorage.removeItem(localDraftKey(report.id));
    } catch (reason) {
      setMessage({ type: 'error', text: reason instanceof Error ? reason.message : 'Draft gagal dibatalkan.' });
    } finally { setSaving(false); }
  };

  const setMenuQty = (menuId: number, value: number) => {
    const next = Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
    setSalesQty((values) => ({ ...values, [menuId]: next }));
    markDirty();
  };
  const changeInventoryOutgoing = (line: InventoryLine) => {
    setInventory((lines) => lines.map((item) => item.inventoryItemId === line.inventoryItemId ? line : item));
    markDirty();
  };

  const salesCategories = unique(master.menus.map((menu) => menu.category));
  const normalizedQuery = query.trim().toLocaleLowerCase('id-ID');
  const matchingMenus = master.menus.filter((menu) => matchesQuery(normalizedQuery, menu.name, menu.category));
  const visibleMenus = matchingMenus.filter((menu) => {
    if (salesCategory !== 'Semua' && menu.category !== salesCategory) return false;
    if (salesFilter === 'sold') return (salesQty[menu.id] || 0) > 0;
    if (salesFilter === 'zero') return (salesQty[menu.id] || 0) === 0;
    return true;
  });
  const salesGroups = groupBy(visibleMenus, (menu) => menu.category);

  const focusNextSales = (currentId?: number) => {
    const currentIndex = currentId ? matchingMenus.findIndex((menu) => menu.id === currentId) : -1;
    const ordered = [...matchingMenus.slice(currentIndex + 1), ...matchingMenus.slice(0, currentIndex + 1)];
    const next = ordered.find((menu) => menu.id !== currentId) || ordered[0];
    if (!next) return;
    setSalesCategory(next.category); setSalesFilter('all'); setActiveSalesId(next.id);
    window.setTimeout(() => salesInputRefs.current.get(next.id)?.focus(), 0);
  };

  const noteRequired = !readOnly && totals.qty === 0;
  const submitHint = !canSubmit
    ? `Bisa dikirim mulai ${formatTime(report.access.submitOpensAt)} WIB`
    : noteRequired && !note.trim() ? 'Isi catatan shift karena belum ada penjualan'
      : `Siap dikirim ke rekap manajemen${report.status === 'DRAFT' ? `. Terkirim otomatis pukul ${formatTime(report.access.endsAt)} WIB` : ''}`;
  const submitButton = <button type="button" className="button button-primary submit-report" onClick={submit} disabled={saving || !canSubmit} aria-describedby="submit-hint">Kirim laporan <Send size={17} /></button>;

  const managerBoxes = <>
        {user?.role === 'MANAGEMENT' && report.status === 'RECORDED' && <div className="reopen-box"><strong>Buka kembali laporan</strong><p>{report.needsAssignee ? 'Tidak ada staff yang mengisi laporan ini. Pilih staff yang bertugas agar dapat melengkapinya.' : `Gunakan jika laporan belum lengkap atau ada data yang harus diperbaiki. ${report.submittedByName} akan melakukan koreksi.`}</p>{report.needsAssignee && <ReopenStaffField value={reopenAssignee} onChange={setReopenAssignee} />}<label htmlFor="reopen-reason">Alasan perbaikan <small id="reopen-help">Minimal 10 karakter.</small><textarea id="reopen-reason" aria-describedby="reopen-help" aria-invalid={reopenReason.length > 0 && reopenReason.trim().length < 10} value={reopenReason} onChange={(event) => setReopenReason(event.target.value)} placeholder="Contoh: jumlah stok akhir perlu dikoreksi" /></label><button type="button" className="button button-warning button-wide" onClick={reopen} disabled={saving}><AlertTriangle size={16} /> Buka untuk diperbaiki</button></div>}
        {user?.role === 'MANAGEMENT' && ['DRAFT', 'REOPENED'].includes(report.status) && <AssignBox report={report} onAssigned={(next, text) => { setReport(next); setMessage({ type: 'success', text }); }} />}
        {user?.role === 'MANAGEMENT' && report.status === 'DRAFT' && <div className="cancel-draft-box"><strong>Batalkan draft ini</strong><p>Gunakan jika laporan dibuat untuk tanggal atau shift yang keliru. Riwayat pembatalan tetap disimpan.</p><label htmlFor="cancel-reason">Alasan pembatalan <small id="cancel-help">Minimal 10 karakter.</small><textarea id="cancel-reason" aria-describedby="cancel-help" aria-invalid={cancelReason.length > 0 && cancelReason.trim().length < 10} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} placeholder="Contoh: draft dibuat pada shift yang salah" /></label><button type="button" className="button button-danger button-wide" onClick={cancelDraft} disabled={saving}><AlertTriangle size={16} /> Batalkan draft</button></div>}
  </>;
  if (readOnly) return <ReadOnlyReport report={report} message={message} managerBoxes={managerBoxes} />;

  const isDrink = (category: string) => /minum|drink|kopi|coffee|tea|teh/i.test(category);
  const catIcon = (category: string) => isDrink(category) ? catDrinkIcon : catFoodIcon;
  const itemIcon = (category: string) => isDrink(category) ? coffeeIcon : croissantIcon;
  const soldMenus = master.menus.filter((menu) => (salesQty[menu.id] || 0) > 0);
  const soldPct = master.menus.length ? (soldMenus.length / master.menus.length) * 100 : 0;
  const stateLabel = saveStateLabel(saveState, readOnly);
  const categoryOf = (line: InventoryLine) => master.inventoryItems.find((item) => item.id === line.inventoryItemId)?.category ?? 'Lainnya';
  const isLow = (line: InventoryLine) => roundQty(Math.max(0, line.openingQty + line.incomingQty - line.outgoingQty)) <= line.minimumStockSnapshot;
  const stockCategories = unique(inventory.map(categoryOf));
  const usedLines = inventory.filter((line) => line.outgoingQty > 0);
  const lowLines = inventory.filter(isLow);
  const stockQuery = inventoryFilters.query.trim().toLocaleLowerCase('id-ID');
  const visibleStock = inventory.filter((line) => {
    if (stockQuery && !line.itemNameSnapshot.toLocaleLowerCase('id-ID').includes(stockQuery)) return false;
    if (inventoryFilters.category !== 'Semua' && categoryOf(line) !== inventoryFilters.category) return false;
    if (stockView === 'used') return line.outgoingQty > 0;
    if (stockView === 'low') return isLow(line);
    return true;
  });
  const stockGroups = groupBy(visibleStock, categoryOf);
  const actions = <div className="st-actions">
    <button type="button" className="st-btn st-btn-secondary" onClick={save} disabled={saving}><img src={saveIcon} alt="" width={18} height={18} /><span>Simpan Draf</span></button>
    <button type="button" className="st-btn st-btn-primary" onClick={submit} disabled={saving || !canSubmit} aria-describedby="submit-hint"><img src={sendIcon} alt="" width={18} height={18} /><span>Kirim Laporan</span></button>
  </div>;

  return <div className="st-main st-main--shift staff-report">
    <div className="st-title">
      <h1>{tab === 'sales' ? 'Penjualan Hari Ini' : 'Stok Barang'}</h1>
      <p>{shiftLabel(report.shift.name)} · {formatShiftDate(report.operationalDate, report.shift)} ({report.shift.startTime} – {report.shift.endTime}) · {report.reportNo}</p>
    </div>
    {message && <div className={`alert alert-${message.type}`} role={message.type === 'error' ? 'alert' : 'status'} aria-live="polite">{message.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}{message.text}</div>}

    {tab === 'sales' ? <>
      <section className="st-summary-grid" aria-label="Ringkasan Penjualan Hari Ini">
        <button type="button" className="st-card-link" aria-pressed={salesFilter === 'all'} onClick={() => setSalesFilter('all')}><SummaryCard label="Semua Menu" icon={SUMMARY_ICONS.menu} tone="mint" color="ink" value={`${master.menus.length} Menu`} caption={`${salesCategories.length} kategori aktif`} selected={salesFilter === 'all'} /></button>
        <button type="button" className="st-card-link" aria-pressed={salesFilter === 'sold'} onClick={() => setSalesFilter(salesFilter === 'sold' ? 'all' : 'sold')}><SummaryCard label="Terjual" icon={SUMMARY_ICONS.check} tone="teal" color="teal" value={`${totals.qty} Item`} caption={`${soldMenus.length} menu terjual`} progress={soldPct} selected={salesFilter === 'sold'} /></button>
        <button type="button" className="st-card-link" aria-pressed={salesFilter === 'zero'} onClick={() => setSalesFilter(salesFilter === 'zero' ? 'all' : 'zero')}><SummaryCard label="Belum Terjual" icon={SUMMARY_ICONS.alert} tone="orange" color="orange" value={`${master.menus.length - soldMenus.length} Menu`} caption={soldMenus.length ? 'Belum ada qty' : 'Belum ada transaksi'} selected={salesFilter === 'zero'} /></button>
        <SummaryCard label="Status" icon={sendIcon} tone="rose" color="rose" value={report.status === 'REOPENED' ? 'Perbaiki' : 'Draf'} caption={canSubmit ? 'Siap dikirim' : 'Belum bisa dikirim'} />
      </section>

      <div className="st-split">
        <section className="st-glass st-menu-section">
          <div className="st-search-row">
            <label className="st-search">
              <img src={searchIcon} alt="" width={18} height={18} />
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Cari nama menu" placeholder="Cari nama menu" />
            </label>
            <label className="st-round-btn st-round-btn-40 st-filter-select" aria-label="Pilih kategori menu">
              <img src={filterIcon} alt="" width={18} height={18} />
              <select value={salesCategory} onChange={(event) => setSalesCategory(event.target.value)} aria-label="Kategori menu">
                <option value="Semua">Semua kategori</option>
                {salesCategories.map((category) => <option value={category} key={category}>{category}</option>)}
              </select>
            </label>
          </div>
          <div className="st-filter-head">
            <h2>{salesFilter === 'sold' ? 'Menu Terjual Hari Ini' : salesFilter === 'zero' ? 'Menu Belum Terjual' : salesCategory === 'Semua' ? 'Daftar Menu' : salesCategory}</h2>
            <span className="st-badge">{visibleMenus.length} item</span>
          </div>
          <div className="st-menu-list">
            {salesGroups.length ? salesGroups.map(([category, menus]) => <section className="st-category" key={category} aria-labelledby={`sales-${slug(category)}`}>
              <div className="st-category-head">
                <div className="st-category-title">
                  <span className={`st-icon-box st-icon-28 st-tone-${isDrink(category) ? 'mint' : 'orange'}`}><img src={catIcon(category)} alt="" width={14} height={14} /></span>
                  <h3 id={`sales-${slug(category)}`}>{category}</h3>
                </div>
                <span className="st-count-pill">{menus.length} item</span>
              </div>
              <div className="st-category-items">{menus.map((menu) => {
                const qty = salesQty[menu.id] || 0;
                return <article key={menu.id} className="st-menu-row">
                  <div className="st-menu-info">
                    <span className={`st-icon-box st-icon-40 st-tone-${isDrink(category) ? 'teal' : 'orange'}`}><img src={itemIcon(category)} alt="" width={18} height={18} /></span>
                    <div className="st-menu-text"><h3>{menu.name}</h3><p>{currency(menu.price)}</p></div>
                  </div>
                  <div className="st-menu-control">
                    <div className="st-stepper">
                      <button type="button" className="st-stepper-btn st-stepper-minus" aria-label={`Kurangi ${menu.name}`} disabled={qty === 0} onClick={() => setMenuQty(menu.id, qty - 1)}><img src={minusIcon} alt="" width={16} height={16} /></button>
                      <input className={`st-stepper-qty${qty > 0 ? ' is-active' : ''}`} type="number" inputMode="numeric" min="0" step="1" value={qty} aria-label={`Jumlah ${menu.name}`} onFocus={(event) => event.currentTarget.select()} onKeyDown={(event) => { if (['.', ',', 'e', 'E', '-', '+'].includes(event.key)) event.preventDefault(); }} onChange={(event) => setMenuQty(menu.id, Number(event.target.value))} />
                      <button type="button" className="st-stepper-btn st-stepper-plus" aria-label={`Tambah ${menu.name}`} onClick={() => setMenuQty(menu.id, qty + 1)}><img src={plusIcon} alt="" width={16} height={16} /></button>
                    </div>
                    <span className={`st-menu-total${qty > 0 ? ' is-active' : ''}`}>Total {currency(qty * menu.price)}</span>
                  </div>
                </article>;
              })}</div>
            </section>) : <EntryEmpty query={query} pending={pendingSales} />}
          </div>
        </section>

        <section className="st-glass st-report" aria-label="Laporan barang terjual">
          <div className="st-report-head">
            <div><h2>Report Terjual Hari Ini</h2><p>Rekap otomatis barang terjual</p></div>
            <span className="st-pcs-pill">{totals.qty} Pcs</span>
          </div>
          <div className="st-report-list">
            {soldMenus.length === 0 && <p className="st-report-empty">Belum ada menu terjual.</p>}
            {soldMenus.map((menu) => <div key={menu.id} className="st-report-row">
              <div><div className="st-report-name">{menu.name}</div><div className="st-report-detail">{salesQty[menu.id]} pcs × {currency(menu.price)}</div></div>
              <div className="st-report-name">{currency((salesQty[menu.id] || 0) * menu.price)}</div>
            </div>)}
          </div>
          <div className="st-report-footer">
            <div className="st-total-box"><span>Total Pendapatan Hari Ini</span><strong>{currency(totals.sales)}</strong></div>
            <label className="st-note-field">
              <span className="sr-only">Catatan shift</span>
              <textarea id="shift-note" className="st-notes" rows={2} maxLength={500} value={note} aria-required={noteRequired} aria-describedby="shift-note-help" onChange={(event) => { setNote(event.target.value); markDirty(); }} placeholder="Tambahkan catatan penjualan (contoh: selisih kas, promo, atau stok habis)..." />
              <small id="shift-note-help" className={noteRequired ? 'is-required' : ''}>{noteRequired ? 'Wajib diisi karena belum ada penjualan. Jelaskan kondisinya.' : 'Catatan shift (opsional).'}</small>
            </label>
            {actions}
            <small id="submit-hint" className="st-submit-hint">{stateLabel} · {submitHint}</small>
          </div>
        </section>
      </div>
    </> : <>
      <section className="st-summary-grid" aria-label="Ringkasan Inventori Hari Ini">
        <button type="button" className="st-card-link" aria-pressed={stockView === 'all'} onClick={() => setStockView('all')}><SummaryCard label="Semua Barang" icon={SUMMARY_ICONS.menu} tone="mint" color="ink" value={`${inventory.length} Barang`} caption={`${stockCategories.length} kategori`} selected={stockView === 'all'} /></button>
        <button type="button" className="st-card-link" aria-pressed={stockView === 'used'} onClick={() => setStockView(stockView === 'used' ? 'all' : 'used')}><SummaryCard label="Terpakai Hari Ini" icon={SUMMARY_ICONS.check} tone="teal" color="teal" value={`${usedLines.length} Barang`} caption={usedLines.length ? 'barang terpakai' : 'Belum ada pemakaian'} progress={inventory.length ? (usedLines.length / inventory.length) * 100 : 0} selected={stockView === 'used'} /></button>
        <button type="button" className="st-card-link" aria-pressed={stockView === 'low'} onClick={() => setStockView(stockView === 'low' ? 'all' : 'low')}><SummaryCard label="Stok Menipis" icon={SUMMARY_ICONS.alert} tone="orange" color="orange" value={`${lowLines.length} Barang`} caption={lowLines.length ? 'Perlu restok segera' : 'Semua aman'} selected={stockView === 'low'} /></button>
        <SummaryCard label="Status" icon={sendIcon} tone="rose" color="rose" value={report.status === 'REOPENED' ? 'Perbaiki' : 'Draf'} caption={canSubmit ? 'Siap dikirim' : 'Belum bisa dikirim'} />
      </section>

      <div className="st-split">
        <section className="st-glass st-menu-section">
          <div className="st-search-row">
            <label className="st-search">
              <img src={searchIcon} alt="" width={18} height={18} />
              <input type="search" value={inventoryFilters.query} onChange={(event) => setInventoryFilters({ ...inventoryFilters, query: event.target.value })} aria-label="Cari nama barang" placeholder="Cari nama barang" />
            </label>
            <label className="st-round-btn st-round-btn-40 st-filter-select" aria-label="Pilih kategori barang">
              <img src={filterIcon} alt="" width={18} height={18} />
              <select value={inventoryFilters.category} onChange={(event) => setInventoryFilters({ ...inventoryFilters, category: event.target.value })} aria-label="Kategori barang">
                <option value="Semua">Semua kategori</option>
                {stockCategories.map((category) => <option value={category} key={category}>{category}</option>)}
              </select>
            </label>
          </div>
          <div className="st-filter-head">
            <h2>{stockView === 'used' ? 'Barang Terpakai' : stockView === 'low' ? 'Stok Menipis' : inventoryFilters.category === 'Semua' ? 'Daftar Inventori' : inventoryFilters.category}</h2>
            <span className="st-badge">{visibleStock.length} item</span>
          </div>
          <div className="st-menu-list">
            {stockGroups.length ? stockGroups.map(([category, lines]) => <section className="st-category" key={category} aria-labelledby={`stock-${slug(category)}`}>
              <div className="st-category-head">
                <div className="st-category-title">
                  <span className="st-icon-box st-icon-28 st-tone-mint"><Package size={14} /></span>
                  <h3 id={`stock-${slug(category)}`}>{category}</h3>
                </div>
                <span className="st-count-pill">{lines.length} item</span>
              </div>
              <div className="st-category-items">{lines.map((line) => {
                const available = roundQty(line.openingQty + line.incomingQty);
                const excess = roundQty(Math.max(0, line.outgoingQty - available));
                const ending = roundQty(Math.max(0, available - line.outgoingQty));
                const low = ending <= line.minimumStockSnapshot;
                const step = quantityStep(line.unitSnapshot);
                return <article key={line.inventoryItemId} className="st-menu-row st-stock-row">
                  <div className="st-menu-info">
                    <span className="st-icon-box st-icon-40 st-tone-mint"><Package size={18} /></span>
                    <div className="st-menu-text"><h3>{line.itemNameSnapshot}</h3><p>Stok awal {formatQty(available)} {line.unitSnapshot}</p></div>
                  </div>
                  <div className="st-menu-control">
                    <div className="st-stepper">
                      <button type="button" className="st-stepper-btn st-stepper-minus" aria-label={`Kurangi pemakaian ${line.itemNameSnapshot}`} disabled={line.outgoingQty === 0} onClick={() => changeInventoryOutgoing(applyOutgoing(line, line.outgoingQty - step))}><img src={minusIcon} alt="" width={16} height={16} /></button>
                      <input className={`st-stepper-qty${line.outgoingQty > 0 ? ' is-active' : ''}`} type="number" inputMode={quantityInputMode(line.unitSnapshot)} min="0" step={step} value={line.outgoingQty} aria-label={`Stok keluar ${line.itemNameSnapshot}`} onFocus={(event) => event.currentTarget.select()} onKeyDown={(event) => blockInvalidQuantityKey(event, line.unitSnapshot)} onChange={(event) => changeInventoryOutgoing(applyOutgoing(line, Number(event.target.value)))} />
                      <button type="button" className="st-stepper-btn st-stepper-plus" aria-label={`Tambah pemakaian ${line.itemNameSnapshot}`} onClick={() => changeInventoryOutgoing(applyOutgoing(line, line.outgoingQty + step))}><img src={plusIcon} alt="" width={16} height={16} /></button>
                    </div>
                    <span className={`st-menu-total${low ? ' is-low' : line.outgoingQty > 0 ? ' is-active' : ''}`}>Stok akhir {formatQty(ending)} {line.unitSnapshot}</span>
                  </div>
                  {excess > 0 && <p className="st-stock-warn" role="status"><AlertTriangle size={14} /><span>Melebihi stok sistem {formatQty(excess)} {line.unitSnapshot}. Bila benar, tetap dicatat dan diperiksa Management.</span></p>}
                </article>;
              })}</div>
            </section>) : <p className="st-report-empty">{inventory.length ? 'Tidak ada barang yang cocok dengan pencarian atau filter.' : 'Belum ada barang dalam laporan ini.'}</p>}
          </div>
        </section>

        <section className="st-glass st-report" aria-label="Laporan inventori">
          <div className="st-report-head">
            <div><h2>Report Inventori Hari Ini</h2><p>Rekap otomatis stok awal &amp; stok akhir</p></div>
            <span className="st-pcs-pill">{formatQty(usedLines.reduce((sum, line) => sum + line.outgoingQty, 0))} pcs</span>
          </div>
          <div className="st-report-list">
            {usedLines.length === 0 && <p className="st-report-empty">Belum ada stok keluar.</p>}
            {usedLines.map((line) => {
              const available = roundQty(line.openingQty + line.incomingQty);
              return <div key={line.inventoryItemId} className="st-report-row">
                <div><div className="st-report-name">{line.itemNameSnapshot}</div><div className="st-report-detail">Awal {formatQty(available)} {line.unitSnapshot} → Akhir {formatQty(roundQty(Math.max(0, available - line.outgoingQty)))} {line.unitSnapshot}</div></div>
                <span className="st-out-pill">−{formatQty(line.outgoingQty)} {line.unitSnapshot}</span>
              </div>;
            })}
          </div>
          <div className="st-report-footer">
            <div className="st-total-box"><span>Total Barang Terpakai</span><strong>{usedLines.length} Barang</strong></div>
            <label className="st-note-field">
              <span className="sr-only">Catatan inventori</span>
              <textarea id="shift-note" className="st-notes" rows={2} maxLength={500} value={note} aria-required={noteRequired} aria-describedby="shift-note-help" onChange={(event) => { setNote(event.target.value); markDirty(); }} placeholder="Tambahkan catatan stok (contoh: susu bocor, perlu restok supplier)..." />
              <small id="shift-note-help" className={noteRequired ? 'is-required' : ''}>{noteRequired ? 'Wajib diisi karena belum ada penjualan. Jelaskan kondisinya.' : 'Catatan shift (opsional).'}</small>
            </label>
            {actions}
            <small id="submit-hint" className="st-submit-hint">{stateLabel} · {submitHint}</small>
          </div>
        </section>
      </div>
    </>}
  </div>;
}

/** Staff aktif yang dapat ditunjuk; null selama dimuat. */
function useActiveStaff(onError: (message: string) => void) {
  const [staff, setStaff] = useState<User[] | null>(null);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    api<{ users: (User & { isActive: boolean })[] }>('/master')
      .then((result) => setStaff(result.users.filter((item) => item.role === 'STAFF' && item.isActive)))
      .catch(() => onErrorRef.current('Daftar staff gagal dimuat. Muat ulang halaman untuk mencoba lagi.'));
  }, []);
  return staff;
}

function ReopenStaffField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [error, setError] = useState('');
  const staff = useActiveStaff(setError);
  return <>
    {error && <p className="assign-error" role="alert">{error}</p>}
    <label htmlFor="reopen-staff">Staff yang mengisi<select id="reopen-staff" value={value} disabled={!staff?.length} onChange={(event) => onChange(event.target.value)}><option value="">{staff && !staff.length ? 'Tidak ada staff aktif' : 'Pilih staff'}</option>{staff?.map((item) => <option key={item.id} value={item.id}>{item.fullName}</option>)}</select></label>
  </>;
}

function AssignBox({ report, onAssigned }: { report: ShiftReport; onAssigned: (report: ShiftReport, message: string) => void }) {
  const [assigneeId, setAssigneeId] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const staff = useActiveStaff(setError);
  const candidates = staff?.filter((item) => item.id !== report.submittedBy) || [];
  const assign = async () => {
    if (!assigneeId) { setError('Pilih staff pengganti.'); document.getElementById('assign-staff')?.focus(); return; }
    if (reason.trim().length < 10) { setError('Jelaskan alasan pengalihan minimal 10 karakter.'); document.getElementById('assign-reason')?.focus(); return; }
    setSaving(true); setError('');
    try {
      const result = await api<{ report: ShiftReport; message: string }>(`/shift-reports/${report.id}/assign`, { method: 'POST', body: JSON.stringify({ assigneeId: Number(assigneeId), reason }) });
      setAssigneeId(''); setReason('');
      onAssigned(result.report, result.message);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Laporan gagal dialihkan.'); }
    finally { setSaving(false); }
  };
  return <div className="reopen-box assign-box">
    <strong>Alihkan penanggung jawab</strong>
    <p>Saat ini ditangani {report.submittedByName}. Staff pengganti akan melanjutkan isian yang sudah tersimpan.</p>
    {error && <p className="assign-error" role="alert">{error}</p>}
    <label htmlFor="assign-staff">Staff pengganti<select id="assign-staff" value={assigneeId} disabled={!candidates.length} onChange={(event) => setAssigneeId(event.target.value)}><option value="">{staff && !candidates.length ? 'Tidak ada staff aktif lain' : 'Pilih staff'}</option>{candidates.map((item) => <option key={item.id} value={item.id}>{item.fullName}</option>)}</select></label>
    <label htmlFor="assign-reason">Alasan pengalihan <small id="assign-help">Minimal 10 karakter.</small><textarea id="assign-reason" aria-describedby="assign-help" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Contoh: staff semula pulang karena sakit" /></label>
    <button type="button" className="button button-secondary button-wide" onClick={() => void assign()} disabled={saving || !candidates.length}><UserRoundCog size={16} /> {saving ? 'Mengalihkan…' : 'Alihkan laporan'}</button>
  </div>;
}

function EntryEmpty({ query, pending }: { query: string; pending: number }) {
  return <div className="entry-empty"><CheckCircle2 size={20} /><strong>{query ? 'Item tidak ditemukan' : pending === 0 ? 'Semua item sudah diperiksa' : 'Tidak ada item pada filter ini'}</strong><span>{query ? 'Coba nama atau kode lain.' : pending === 0 ? 'Lanjutkan ke bagian berikutnya atau tinjau laporan.' : 'Pilih filter Semua untuk melihat item lainnya.'}</span></div>;
}

const buildPayload = (master: Bootstrap, salesQty: Record<number, number>, inventory: InventoryLine[], note: string) => ({
  sales: master.menus.filter((menu) => (salesQty[menu.id] || 0) > 0).map((menu) => ({ menuItemId: menu.id, qtySold: Number(salesQty[menu.id]), note: undefined })),
  inventory: inventory.map((line) => ({ inventoryItemId: line.inventoryItemId, outgoingQty: Number(line.outgoingQty) })),
  shiftNote: note || undefined,
});
const readLocalDraft = (reportId: number): LocalReportDraft | null => {
  try { const raw = localStorage.getItem(localDraftKey(reportId)); return raw ? JSON.parse(raw) as LocalReportDraft : null; } catch { return null; }
};
const rebaseLocalDraft = (reportId: number, baseUpdatedAt: string) => {
  const draft = readLocalDraft(reportId);
  if (draft) localStorage.setItem(localDraftKey(reportId), JSON.stringify({ ...draft, baseUpdatedAt }));
};
/** Jeda menuju pergantian status waktu berikutnya, dihitung dari jam server. */
const nextAccessChange = (access: ShiftAccess) => {
  const now = Date.parse(access.serverNow);
  const upcoming = [access.startsAt, access.submitOpensAt, access.endsAt]
    .map((value) => Date.parse(value) - now).filter((delay) => delay >= 0);
  return upcoming.length ? Math.min(...upcoming) + 1000 : null;
};
const localDraftKey = (reportId: number) => `mood-station-report-draft-${reportId}`;
const matchesQuery = (query: string, ...values: string[]) => !query || values.some((value) => value.toLocaleLowerCase('id-ID').includes(query));
const unique = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, 'id-ID'));
const groupBy = <T,>(items: T[], getKey: (item: T) => string): [string, T[]][] => {
  const groups = new Map<string, T[]>();
  items.forEach((item) => { const key = getKey(item); groups.set(key, [...(groups.get(key) || []), item]); });
  return [...groups.entries()];
};
const slug = (value: string) => value.toLocaleLowerCase('id-ID').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const saveStateLabel = (state: SaveState, readOnly: boolean | null | undefined) => readOnly ? 'Mode lihat' : ({ idle: 'Belum ada perubahan', dirty: 'Tersimpan di perangkat', saving: 'Menyimpan ke server…', saved: 'Tersimpan otomatis', error: 'Server belum tersambung' }[state]);
const shiftWindowTitle = (state: ShiftReport['access']['state']) => ({ ACTIVE: 'Shift sedang aktif', UPCOMING: 'Shift belum dimulai', EXPIRED: 'Batas input sudah lewat' }[state]);
