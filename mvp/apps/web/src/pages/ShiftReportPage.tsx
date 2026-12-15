import {
  AlertTriangle, ArrowLeft, Check, CheckCircle2, ChevronRight, ClipboardList, Clock3,
  Minus, Package, Plus, Save, Search, Send, ShoppingBag, UserRoundCog,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorState, LoadingState, StatusBadge, currency, formatShiftDate, formatTime, isAutoSubmitted, shiftLabel } from '../components/Ui';
import { emptyInventoryFilters, InventoryChecklist } from '../components/InventoryChecklist';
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
  const [tab, setTab] = useState<EntryTab>('sales');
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
  const matchingMenus = master.menus.filter((menu) => matchesQuery(normalizedQuery, menu.code, menu.name, menu.category));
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

  return <div className={`report-page simplified-report ${!readOnly ? 'report-page-editable' : ''}`}>
    <header className="report-header">
      <button className="icon-button" onClick={() => navigate(-1)} aria-label="Kembali"><ArrowLeft size={20} /></button>
      <div><span className="context-label">{report.reportNo}</span><h1>{shiftLabel(report.shift.name)} · {formatShiftDate(report.operationalDate, report.shift)}</h1><p>{report.shift.startTime}–{report.shift.endTime} WIB · {report.needsAssignee ? 'Belum diisi staff' : `Diisi oleh ${report.submittedByName}`}</p></div>
      <StatusBadge status={report.status} />
    </header>

    {message && <div className={`alert alert-${message.type}`} role={message.type === 'error' ? 'alert' : 'status'} aria-live="polite">{message.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}{message.text}</div>}
    {report.status === 'DRAFT' && readOnly && <div className={`shift-window-note window-${report.access.state.toLowerCase()}`}><Clock3 size={19} /><div><strong>{shiftWindowTitle(report.access.state)}</strong><span>{report.access.message}</span></div></div>}

    <div className="report-layout">
      <section className="report-form panel">
        <div className="report-tabs" role="group" aria-label="Pilih bagian laporan">
          <button type="button" aria-pressed={tab === 'sales'} className={tab === 'sales' ? 'active' : ''} onClick={() => setTab('sales')}>
            <ShoppingBag size={18} /><div><span>Penjualan</span><small>{totals.qty} item terjual</small></div><Check size={17} />
          </button>
          <button type="button" aria-pressed={tab === 'inventory'} className={tab === 'inventory' ? 'active' : ''} onClick={() => setTab('inventory')}>
            <Package size={18} /><div><span>Stok barang</span><small>{inventory.length} barang</small></div><Check size={17} />
          </button>
        </div>

        {tab === 'sales' && <div className="entry-command" data-ui>
          <div className="entry-progress-row">
            <div><strong>{totals.qty}</strong><span>item terjual</span></div>
            <span className={`autosave-state save-${saveState}`} role="status" aria-live="polite">{saveStateLabel(saveState, readOnly)}</span>
          </div>
          <label className="entry-search"><Search size={17} /><span className="sr-only">Cari item</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={tab === 'sales' ? 'Cari menu atau kode' : 'Cari nama barang'} /></label>
          <div className="entry-filter-controls">
            <label><span>Status</span><select value={salesFilter} onChange={(event) => setSalesFilter(event.target.value as EntryFilter)}>
              <option value="all">Semua</option>
              <option value="sold">Ada penjualan</option>
              <option value="zero">Qty 0</option>
            </select></label>
            <label><span>Kategori</span><select value={salesCategory} onChange={(event) => setSalesCategory(event.target.value)}>
              <option value="Semua">Semua</option>
              {salesCategories.map((category) => <option value={category} key={category}>{category}</option>)}
            </select></label>
            {!readOnly && <button type="button" className="entry-next" onClick={() => focusNextSales(activeSalesId || undefined)}>Menu berikutnya <ChevronRight size={15} /></button>}
          </div>
        </div>}

        {tab === 'sales' ? <div className="form-section rapid-entry-section">
          <div className="form-title"><div><h2>Penjualan menu</h2><p>Semua qty dimulai dari 0. Ubah hanya menu yang terjual.</p></div><div className="form-completion"><strong>{totals.qty}</strong><span>item terjual</span></div></div>
          {salesGroups.length ? <div className="entry-groups">{salesGroups.map(([category, menus]) => {
            const categoryTotal = master.menus.filter((menu) => menu.category === category).length;
            const categorySold = master.menus.filter((menu) => menu.category === category && (salesQty[menu.id] || 0) > 0).length;
            return <section className="entry-category" key={category} aria-labelledby={`sales-${slug(category)}`}>
              <div className="entry-category-heading"><div><h3 id={`sales-${slug(category)}`}>{category}</h3><span>{categorySold} dari {categoryTotal} menu terjual</span></div></div>
              <div className="sales-list">{menus.map((menu) => {
                const qty = salesQty[menu.id] || 0;
                const checked = qty > 0;
                return <div className={`sales-row ${checked ? 'sales-row-filled' : ''}`} key={menu.id}>
                  <span className="item-code">{menu.code}</span>
                  <div className="sales-item-copy"><strong>{menu.name}</strong><small>{currency(menu.price)} · {qty} terjual</small></div>
                  <div className="qty-stepper" aria-label={`Qty ${menu.name}`}>
                    <button type="button" disabled={readOnly || qty === 0} onClick={() => { setActiveSalesId(menu.id); setMenuQty(menu.id, qty - 1); }} aria-label={`Kurangi ${menu.name}`}><Minus size={15} /></button>
                    <input ref={(element) => { if (element) salesInputRefs.current.set(menu.id, element); else salesInputRefs.current.delete(menu.id); }} type="number" inputMode="numeric" min="0" step="1" disabled={readOnly} value={qty} aria-label={`Jumlah ${menu.name}`} onFocus={(event) => { setActiveSalesId(menu.id); event.currentTarget.select(); }} onKeyDown={(event) => { if (['.', ',', 'e', 'E', '-', '+'].includes(event.key)) event.preventDefault(); if (event.key === 'Enter') { event.preventDefault(); focusNextSales(menu.id); } }} onChange={(event) => setMenuQty(menu.id, Number(event.target.value))} />
                    <button type="button" disabled={readOnly} onClick={() => { setActiveSalesId(menu.id); setMenuQty(menu.id, qty + 1); }} aria-label={`Tambah ${menu.name}`}><Plus size={15} /></button>
                  </div>
                  <div className="line-total">{currency(qty * menu.price)}</div>
                </div>;
              })}</div>
            </section>;
          })}</div> : <EntryEmpty query={query} pending={pendingSales} />}
          <label className={`field-full ${noteRequired ? 'field-required' : ''}`}><span>Catatan shift {noteRequired ? <b className="required-mark">Wajib</b> : <span className="optional-mark">(opsional)</span>}</span><small id="shift-note-help">{noteRequired ? 'Wajib diisi karena belum ada penjualan. Jelaskan kondisinya.' : 'Tulis bila ada kondisi khusus selama shift.'}</small><textarea id="shift-note" aria-describedby="shift-note-help" aria-required={noteRequired} maxLength={500} disabled={readOnly} value={note} onChange={(event) => { setNote(event.target.value); markDirty(); }} placeholder="Contoh: mesin kopi sedang diperbaiki" /></label>
          <button type="button" className="button button-secondary next-button" onClick={() => setTab('inventory')}>Lanjut ke stok barang <ChevronRight size={17} /></button>
        </div> : <InventoryChecklist lines={inventory} readOnly={readOnly} categories={master.inventoryItems} filters={inventoryFilters} onFiltersChange={setInventoryFilters} onChange={changeInventoryOutgoing} />}

      </section>

      <aside className="report-summary panel">
        <details className="report-summary-disclosure" open={readOnly || !isMobile}><summary>Ringkasan laporan <span>{currency(totals.sales)}</span></summary>
        
        <span className="context-label">Ringkasan shift</span><h2>{readOnly ? 'Hasil laporan' : 'Periksa sebelum submit'}</h2>
        <div className="summary-list"><div><span><ClipboardList size={17} /> Item terjual</span><strong>{totals.qty}</strong></div><div><span>Total penjualan</span><strong>{currency(totals.sales)}</strong></div><div><span>Total komisi</span><strong>{currency(totals.commission)}</strong></div><div><span>Menu tersedia</span><strong>{master.menus.length}</strong></div><div><span>Barang stok</span><strong>{inventory.length}</strong></div></div>
        {report.flags.length > 0 && <div className="recorded-flags"><strong>Data perlu diperiksa</strong>{report.flags.map((flag) => <span key={flag.id}><AlertTriangle size={15} />{flag.message}</span>)}</div>}
        {!readOnly ? <div className="summary-actions"><button type="button" className="button button-secondary button-wide" onClick={save} disabled={saving}><Save size={17} /> Simpan sekarang</button></div> : <div className="locked-note"><CheckCircle2 size={22} /><div><strong>{report.status === 'DRAFT' ? (report.access.canEdit ? 'Belum dikirim staff' : 'Waktu input sudah ditutup') : report.status === 'REOPENED' ? 'Menunggu perbaikan staff' : 'Laporan sudah dikunci'}</strong><span>{report.status === 'DRAFT' ? report.access.message : report.status === 'REOPENED' ? `Laporan dikembalikan kepada ${report.submittedByName}.` : 'Manajemen perlu membuka kembali laporan sebelum dapat dikoreksi.'}</span></div></div>}
        {user?.role === 'MANAGEMENT' && report.status === 'RECORDED' && <div className="reopen-box"><strong>Buka kembali laporan</strong><p>{report.needsAssignee ? 'Tidak ada staff yang mengisi laporan ini. Pilih staff yang bertugas agar dapat melengkapinya.' : `Gunakan jika laporan belum lengkap atau ada data yang harus diperbaiki. ${report.submittedByName} akan melakukan koreksi.`}</p>{report.needsAssignee && <ReopenStaffField value={reopenAssignee} onChange={setReopenAssignee} />}<label htmlFor="reopen-reason">Alasan perbaikan <small id="reopen-help">Minimal 10 karakter.</small><textarea id="reopen-reason" aria-describedby="reopen-help" aria-invalid={reopenReason.length > 0 && reopenReason.trim().length < 10} value={reopenReason} onChange={(event) => setReopenReason(event.target.value)} placeholder="Contoh: jumlah stok akhir perlu dikoreksi" /></label><button type="button" className="button button-warning button-wide" onClick={reopen} disabled={saving}><AlertTriangle size={16} /> Buka untuk diperbaiki</button></div>}
        {user?.role === 'MANAGEMENT' && ['DRAFT', 'REOPENED'].includes(report.status) && <AssignBox report={report} onAssigned={(next, text) => { setReport(next); setMessage({ type: 'success', text }); }} />}
        {user?.role === 'MANAGEMENT' && report.status === 'DRAFT' && <div className="cancel-draft-box"><strong>Batalkan draft ini</strong><p>Gunakan jika laporan dibuat untuk tanggal atau shift yang keliru. Riwayat pembatalan tetap disimpan.</p><label htmlFor="cancel-reason">Alasan pembatalan <small id="cancel-help">Minimal 10 karakter.</small><textarea id="cancel-reason" aria-describedby="cancel-help" aria-invalid={cancelReason.length > 0 && cancelReason.trim().length < 10} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} placeholder="Contoh: draft dibuat pada shift yang salah" /></label><button type="button" className="button button-danger button-wide" onClick={cancelDraft} disabled={saving}><AlertTriangle size={16} /> Batalkan draft</button></div>}
        </details>
        {!readOnly && !isMobile && <div className="desktop-report-actions"><span className={`autosave-state save-${saveState}`} role="status">{saveStateLabel(saveState, readOnly)}</span>{submitButton}<small id="submit-hint">{submitHint}</small></div>}
      </aside>
    </div>

    {!readOnly && isMobile && <div className="mobile-report-bar"><div><span>{saveStateLabel(saveState, readOnly)}</span><strong id="submit-hint">{submitHint}</strong></div>{submitButton}</div>}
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
