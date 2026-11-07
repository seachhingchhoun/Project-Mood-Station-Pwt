import { ArrowDownRight, ArrowUpRight, Boxes, CheckCircle2, History, PackagePlus, RotateCcw, Save, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '../api';
import { currency, ErrorState, LoadingState, PageHeader } from '../components/Ui';
import { blockInvalidQuantityKey, normalizeQuantity, quantityInputMode, quantityStep } from '../quantity';
import type { InventoryItem, InventoryPosition, Purchase, StockAdjustment, StockMovement } from '../types';

type Tab = 'purchase' | 'adjustment' | 'history';
interface OperationsData { positions: InventoryPosition[]; purchases: Purchase[]; adjustments: StockAdjustment[]; movements: StockMovement[] }
interface Bootstrap { inventoryItems: InventoryItem[] }

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });

export function InventoryOperationsPage() {
  const [data, setData] = useState<OperationsData | null>(null);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [tab, setTab] = useState<Tab>('purchase');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const [operations, bootstrap] = await Promise.all([api<OperationsData>('/inventory-operations'), api<Bootstrap>('/bootstrap')]);
      setData(operations); setItems(bootstrap.inventoryItems); setError('');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Data gagal dimuat.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  if (!data) return error ? <ErrorState message={error} onRetry={() => void load()} /> : <LoadingState label="Memuat posisi stok…" />;

  return <div className="page-wrap">
    <PageHeader eyebrow="Kontrol inventory" title="Stok & pembelian" description="Lihat posisi stok, catat barang masuk, dan lakukan koreksi dengan jejak perubahan yang lengkap." />
    {error && <div className="alert alert-error" role="alert">{error}</div>}
    <PositionStrip positions={data.positions} />
    <div className="operations-tabs">
      <button type="button" className={tab === 'purchase' ? 'active' : ''} aria-pressed={tab === 'purchase'} onClick={() => setTab('purchase')}><PackagePlus size={17} />Pembelian</button>
      <button type="button" className={tab === 'adjustment' ? 'active' : ''} aria-pressed={tab === 'adjustment'} onClick={() => setTab('adjustment')}><Boxes size={17} />Penyesuaian</button>
      <button type="button" className={tab === 'history' ? 'active' : ''} aria-pressed={tab === 'history'} onClick={() => setTab('history')}><History size={17} />Riwayat</button>
    </div>
    {tab === 'purchase' && <PurchaseForm items={items} onSaved={load} />}
    {tab === 'adjustment' && <AdjustmentForm items={items} positions={data.positions} onSaved={load} />}
    {tab === 'history' && <HistoryPanel data={data} onSaved={load} />}
  </div>;
}

function PositionStrip({ positions }: { positions: InventoryPosition[] }) {
  const lowCount = positions.filter((position) => position.quantity <= position.minimumStock).length;
  return <section className="stock-strip panel"><div className="stock-strip-head"><div><span className="context-label">Posisi terbaru</span><h2>Stok saat ini</h2></div><span className={lowCount ? 'stock-attention' : ''}>{lowCount ? `${lowCount} perlu diisi` : `${positions.length} barang aman`}</span></div><div className="stock-cards">{positions.map((position) => {
    const low = position.quantity <= position.minimumStock;
    return <article key={position.inventoryItemId} className={low ? 'stock-low' : ''}><span>{position.itemName}</span><strong>{position.quantity.toLocaleString('id-ID')} <small>{position.unit}</small></strong><em>{low ? `Minimum ${position.minimumStock}` : 'Stok aman'}</em></article>;
  })}</div></section>;
}

function PurchaseForm({ items, onSaved }: { items: InventoryItem[]; onSaved: () => Promise<void> }) {
  const [purchaseDate, setPurchaseDate] = useState(today());
  const [supplierName, setSupplierName] = useState('');
  const [note, setNote] = useState('');
  const [itemQuery, setItemQuery] = useState('');
  const [lines, setLines] = useState<Record<number, { quantity: number; unitCost: number }>>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const selected = items.filter((item) => (lines[item.id]?.quantity || 0) > 0);
  const visibleItems = items.filter((item, index) => {
    const matches = `${item.code} ${item.name} ${item.category}`.toLowerCase().includes(itemQuery.trim().toLowerCase());
    return (lines[item.id]?.quantity || 0) > 0 || (itemQuery.trim() ? matches : index < 12);
  });
  const total = useMemo(() => selected.reduce((sum, item) => sum + lines[item.id].quantity * lines[item.id].unitCost, 0), [selected, lines]);
  const update = (id: number, field: 'quantity' | 'unitCost', value: number) => setLines((current) => ({ ...current, [id]: { quantity: current[id]?.quantity || 0, unitCost: current[id]?.unitCost || 0, [field]: value } }));
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setMessage(null);
    if (!selected.length) return setMessage({ ok: false, text: 'Isi minimal satu kuantitas barang.' });
    setSaving(true);
    try {
      await api('/purchases', { method: 'POST', body: JSON.stringify({ purchaseDate, supplierName: supplierName || undefined, note: note || undefined, lines: selected.map((item) => ({ inventoryItemId: item.id, ...lines[item.id] })) }) });
      setLines({}); setSupplierName(''); setNote(''); setMessage({ ok: true, text: 'Pembelian dikonfirmasi dan stok masuk tercatat.' }); await onSaved();
    } catch (reason) { setMessage({ ok: false, text: reason instanceof Error ? reason.message : 'Pembelian gagal disimpan.' }); }
    finally { setSaving(false); }
  };
  return <form className="operations-panel panel" onSubmit={submit}>
    <div className="operations-heading"><div><span className="context-label">Barang masuk</span><h2>Catat pembelian</h2><p>Transaksi langsung dikonfirmasi dan menghasilkan pergerakan stok.</p></div><div className="purchase-total"><span>Total pembelian</span><strong>{currency(total)}</strong></div></div>
    {message && <div className={`alert alert-${message.ok ? 'success' : 'error'}`} role={message.ok ? 'status' : 'alert'}>{message.text}</div>}
    <div className="operations-meta"><label>Tanggal pembelian<input type="date" value={purchaseDate} onChange={(event) => setPurchaseDate(event.target.value)} required /></label><label>Supplier (opsional)<input value={supplierName} onChange={(event) => setSupplierName(event.target.value)} placeholder="Nama supplier" /></label></div>
    <div className="purchase-finder"><label><Search size={17} /><span className="sr-only">Cari barang</span><input value={itemQuery} onChange={(event) => setItemQuery(event.target.value)} placeholder="Cari nama atau kode barang" /></label><small>{itemQuery ? `${visibleItems.length} barang cocok` : `Menampilkan 12 barang awal dari ${items.length}. Cari untuk barang lainnya.`}</small></div>
    <div className="purchase-lines"><div className="purchase-line purchase-line-head"><span>Barang</span><span>Qty</span><span>Harga satuan</span><span>Subtotal</span></div>{visibleItems.map((item) => <div className="purchase-line" key={item.id}><div><strong>{item.name}</strong><small>{item.code} · {item.unit}</small></div><label className="purchase-input"><span>Qty</span><input aria-label={`Kuantitas ${item.name}`} type="number" inputMode={quantityInputMode(item.unit)} min="0" step={quantityStep(item.unit)} value={lines[item.id]?.quantity || ''} onKeyDown={(event) => blockInvalidQuantityKey(event, item.unit)} onChange={(event) => update(item.id, 'quantity', normalizeQuantity(Number(event.target.value), item.unit))} /></label><label className="purchase-input"><span>Harga satuan</span><input aria-label={`Harga ${item.name}`} type="number" min="0" step="100" value={lines[item.id]?.unitCost || ''} onChange={(event) => update(item.id, 'unitCost', Number(event.target.value))} /></label><strong className="align-right purchase-subtotal">{currency((lines[item.id]?.quantity || 0) * (lines[item.id]?.unitCost || 0))}</strong></div>)}</div>
    <label className="field-full">Catatan pembelian<textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Nomor nota atau keterangan lain (opsional)" /></label>
    <button className="button button-primary operations-submit" disabled={saving}><Save size={17} />{saving ? 'Menyimpan…' : 'Konfirmasi pembelian'}</button>
  </form>;
}

function AdjustmentForm({ items, positions, onSaved }: { items: InventoryItem[]; positions: InventoryPosition[]; onSaved: () => Promise<void> }) {
  const [inventoryItemId, setInventoryItemId] = useState(items[0]?.id || 0);
  const [quantityDelta, setQuantityDelta] = useState(0);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const position = positions.find((item) => item.inventoryItemId === inventoryItemId);
  const selectedItem = items.find((item) => item.id === inventoryItemId);
  const unit = selectedItem?.unit || position?.unit || 'pcs';
  const after = (position?.quantity || 0) + quantityDelta;
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setMessage(null);
    try { await api('/stock-adjustments', { method: 'POST', body: JSON.stringify({ inventoryItemId, quantityDelta, reason }) }); setQuantityDelta(0); setReason(''); setMessage({ ok: true, text: 'Penyesuaian diposting dan jejak stok tersimpan.' }); await onSaved(); }
    catch (error) { setMessage({ ok: false, text: error instanceof Error ? error.message : 'Penyesuaian gagal.' }); }
    finally { setSaving(false); }
  };
  return <form className="operations-panel adjustment-panel panel" onSubmit={submit}>
    <div className="operations-heading"><div><span className="context-label">Koreksi tercatat</span><h2>Penyesuaian stok</h2><p>Gunakan angka positif untuk menambah dan negatif untuk mengurangi.</p></div></div>
    {message && <div className={`alert alert-${message.ok ? 'success' : 'error'}`} role={message.ok ? 'status' : 'alert'}>{message.text}</div>}
    <div className="adjustment-grid"><label>Barang<select value={inventoryItemId} onChange={(event) => { const nextId = Number(event.target.value); const nextUnit = items.find((item) => item.id === nextId)?.unit || 'pcs'; setInventoryItemId(nextId); setQuantityDelta((value) => normalizeQuantity(value, nextUnit)); }}>{items.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.unit})</option>)}</select></label><label>Perubahan qty<input type="number" inputMode={quantityInputMode(unit)} step={quantityStep(unit)} value={quantityDelta || ''} onKeyDown={(event) => blockInvalidQuantityKey(event, unit, true)} onChange={(event) => setQuantityDelta(normalizeQuantity(Number(event.target.value), unit))} placeholder="Contoh: -2 atau 5" required /></label><div className="adjustment-preview"><span>Sebelum</span><strong>{position?.quantity || 0}</strong><span>{quantityDelta >= 0 ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />}</span><span>Sesudah</span><strong className={after < 0 ? 'negative' : ''}>{after}</strong><small>{position?.unit}</small></div></div>
    <label className="field-full">Alasan penyesuaian<textarea minLength={10} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Minimal 10 karakter, misalnya: koreksi hasil stock opname" required /></label>
    <button className="button button-primary operations-submit" disabled={saving || quantityDelta === 0 || after < 0}><CheckCircle2 size={17} />{saving ? 'Memposting…' : 'Posting penyesuaian'}</button>
  </form>;
}

function HistoryPanel({ data, onSaved }: { data: OperationsData; onSaved: () => Promise<void> }) {
  const [reversingId, setReversingId] = useState<number | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseMessage, setReverseMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const reverse = async (adjustment: StockAdjustment) => {
    if (reverseReason.trim().length < 10) {
      setReverseMessage({ ok: false, text: 'Jelaskan alasan pembalikan minimal 10 karakter.' });
      document.getElementById(`reverse-reason-${adjustment.id}`)?.focus();
      return;
    }
    try {
      await api(`/stock-adjustments/${adjustment.id}/reverse`, { method: 'POST', body: JSON.stringify({ reason: reverseReason }) });
      setReverseMessage({ ok: true, text: `${adjustment.adjustmentNo} berhasil dibalikkan.` });
      setReversingId(null); setReverseReason(''); await onSaved();
    } catch (error) { setReverseMessage({ ok: false, text: error instanceof Error ? error.message : 'Pembalikan gagal.' }); }
  };
  return <div className="operations-history">
    {reverseMessage && <div className={`alert alert-${reverseMessage.ok ? 'success' : 'error'}`} role={reverseMessage.ok ? 'status' : 'alert'}>{reverseMessage.text}</div>}
    <section className="panel history-section"><div className="section-heading"><div><span className="context-label">Pembelian</span><h2>Transaksi terbaru</h2></div></div>{data.purchases.length ? <div className="table-wrap"><table><thead><tr><th>Nomor</th><th>Tanggal / supplier</th><th className="align-right">Item</th><th className="align-right">Total</th></tr></thead><tbody>{data.purchases.map((purchase) => <tr key={purchase.id}><td><strong>{purchase.purchaseNo}</strong><span>{purchase.status}</span></td><td>{purchase.purchaseDate}<span>{purchase.supplierName || 'Tanpa supplier'}</span></td><td className="align-right">{purchase.lines.length} jenis</td><td className="align-right"><strong>{currency(purchase.totalAmount)}</strong></td></tr>)}</tbody></table></div> : <Empty label="Belum ada pembelian." />}</section>
    <section className="panel history-section"><div className="section-heading"><div><span className="context-label">Adjustment</span><h2>Koreksi stok</h2></div></div>{data.adjustments.length ? <div className="adjustment-list">{data.adjustments.map((adjustment) => <article key={adjustment.id}><div><strong>{adjustment.adjustmentNo}</strong><span>{adjustment.itemName} · {adjustment.quantityBefore} → {adjustment.quantityAfter} {adjustment.unit}</span><small>{adjustment.reason}</small></div><span className={`status ${adjustment.status === 'POSTED' ? 'status-recorded' : 'status-cancelled'}`}>{adjustment.status}</span>{adjustment.status === 'POSTED' && <button type="button" className="button button-secondary" aria-expanded={reversingId === adjustment.id} onClick={() => { setReversingId(reversingId === adjustment.id ? null : adjustment.id); setReverseReason(''); setReverseMessage(null); }}><RotateCcw size={14} /> Balikkan</button>}{reversingId === adjustment.id && <div className="reverse-adjustment"><label htmlFor={`reverse-reason-${adjustment.id}`}>Alasan pembalikan <small>Minimal 10 karakter. Stok akan dikembalikan otomatis.</small><textarea id={`reverse-reason-${adjustment.id}`} value={reverseReason} onChange={(event) => setReverseReason(event.target.value)} placeholder="Contoh: koreksi dicatat dua kali" /></label><div><button type="button" className="button button-secondary" onClick={() => setReversingId(null)}>Batal</button><button type="button" className="button button-danger" onClick={() => void reverse(adjustment)}>Konfirmasi pembalikan</button></div></div>}</article>)}</div> : <Empty label="Belum ada penyesuaian." />}</section>
    <section className="panel history-section"><div className="section-heading"><div><span className="context-label">Audit stok</span><h2>Pergerakan terbaru</h2></div></div>{data.movements.length ? <div className="movement-list">{data.movements.slice(0, 20).map((movement) => <article key={movement.id}><span className={movement.quantityDelta >= 0 ? 'movement-in' : 'movement-out'}>{movement.quantityDelta >= 0 ? '+' : ''}{movement.quantityDelta}</span><div><strong>{movement.itemName}</strong><small>{movement.movementType.replaceAll('_', ' ')} · {movement.note || 'Tanpa catatan'}</small></div><time>{new Date(movement.occurredAt).toLocaleString('id-ID')}</time></article>)}</div> : <Empty label="Belum ada pergerakan stok." />}</section>
  </div>;
}

function Empty({ label }: { label: string }) { return <div className="empty-state"><History size={18} />{label}</div>; }
