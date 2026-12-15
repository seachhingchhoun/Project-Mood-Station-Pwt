import { AlertTriangle, Minus, Plus, Search } from 'lucide-react';
import { blockInvalidQuantityKey, quantityInputMode, quantityStep } from '../quantity';
import type { InventoryLine } from '../types';

export interface InventoryFilters { query: string; status: 'all' | 'used' | 'zero'; category: string }
export const emptyInventoryFilters: InventoryFilters = { query: '', status: 'all', category: 'Semua' };

interface Props {
  lines: InventoryLine[];
  readOnly: boolean;
  categories: { id: number; category: string }[];
  /** Disimpan di halaman laporan agar pencarian tidak hilang saat berpindah tab. */
  filters: InventoryFilters;
  onFiltersChange: (filters: InventoryFilters) => void;
  onChange: (line: InventoryLine) => void;
}

const display = (value: number) => value.toLocaleString('id-ID', { maximumFractionDigits: 3 });
const round = (value: number) => Math.round(value * 1000) / 1000;

export const formatQty = display;
export const roundQty = round;

/** Hitung ulang satu baris setelah jumlah keluar diubah; qty di atas stok sistem tetap diterima. */
export function applyOutgoing(line: InventoryLine, rawValue: number): InventoryLine {
  const step = quantityStep(line.unitSnapshot);
  const available = round(line.openingQty + line.incomingQty);
  const normalized = Number.isFinite(rawValue)
    ? step === 1 ? Math.trunc(rawValue) : round(rawValue)
    : 0;
  const outgoingQty = Math.max(0, normalized);
  const expectedEndingQty = round(available - outgoingQty);
  const actualEndingQty = Math.max(0, expectedEndingQty);
  return { ...line, outgoingQty, expectedEndingQty, actualEndingQty, varianceQty: round(actualEndingQty - expectedEndingQty), note: undefined };
}

export function InventoryChecklist({ lines, readOnly, categories, filters, onFiltersChange, onChange }: Props) {
  const { query, status, category } = filters;
  const normalizedQuery = query.trim().toLocaleLowerCase('id-ID');
  const visible = lines.filter((line) => {
    if (!line.itemNameSnapshot.toLocaleLowerCase('id-ID').includes(normalizedQuery)) return false;
    if (category !== 'Semua' && categories.find((item) => item.id === line.inventoryItemId)?.category !== category) return false;
    if (status === 'used') return line.outgoingQty > 0;
    if (status === 'zero') return line.outgoingQty === 0;
    return true;
  });
  const usedCount = lines.filter((line) => line.outgoingQty > 0).length;

  const setOutgoing = (line: InventoryLine, rawValue: number) => {
    const step = quantityStep(line.unitSnapshot);
    const available = round(line.openingQty + line.incomingQty);
    const normalized = Number.isFinite(rawValue)
      ? step === 1 ? Math.trunc(rawValue) : round(rawValue)
      : 0;
    // Qty di atas stok sistem tetap diterima; server menandainya untuk diperiksa Management.
    const outgoingQty = Math.max(0, normalized);
    const expectedEndingQty = round(available - outgoingQty);
    const actualEndingQty = Math.max(0, expectedEndingQty);
    onChange({
      ...line,
      outgoingQty,
      expectedEndingQty,
      actualEndingQty,
      varianceQty: round(actualEndingQty - expectedEndingQty),
      note: undefined,
    });
  };

  return <div className={`stock-checklist stock-outgoing-ledger ${readOnly ? 'stock-ledger-readonly' : ''}`}>
    <div className="stock-check-heading">
      <h2>{readOnly ? 'Rincian stok barang' : 'Stok keluar'}</h2>
      <span>{usedCount} dari {lines.length} barang terpakai</span>
    </div>
    {!readOnly && <p className="stock-check-hint">Stok awal diambil dari sistem. Isi jumlah yang keluar; stok akhir dihitung otomatis.</p>}
    <div className="stock-find">
      <label><Search size={18} /><span className="sr-only">Cari barang</span><input type="search" value={query} placeholder="Cari nama barang" onChange={(event) => onFiltersChange({ ...filters, query: event.target.value })} /></label>
    </div>
    <div className="stock-filters">
        <label>Jumlah keluar<select value={status} onChange={(event) => onFiltersChange({ ...filters, status: event.target.value as InventoryFilters['status'] })}><option value="all">Semua</option><option value="used">Lebih dari 0</option><option value="zero">Masih 0</option></select></label>
        <label>Kategori<select value={category} onChange={(event) => onFiltersChange({ ...filters, category: event.target.value })}><option>Semua</option>{[...new Set(categories.map((item) => item.category))].map((value) => <option key={value}>{value}</option>)}</select></label>
    </div>
    <div className="stock-rows">{visible.map((line) => {
      const available = round(line.openingQty + line.incomingQty);
      const excess = round(Math.max(0, line.outgoingQty - available));
      const ending = round(Math.max(0, available - line.outgoingQty));
      const warningId = `stock-excess-${line.inventoryItemId}`;
      return <article key={line.inventoryItemId} className={`stock-row stock-outgoing-row ${line.outgoingQty > 0 ? 'stock-done' : ''} ${excess > 0 ? 'stock-exceeded' : ''}`}>
        <div className="stock-item-name"><strong>{line.itemNameSnapshot}</strong><small>{line.unitSnapshot}</small></div>
        <div className="stock-figure"><span>Stok awal</span><strong>{display(available)} <small>{line.unitSnapshot}</small></strong></div>
        {readOnly ? <div className="stock-figure"><span>Stok keluar</span><strong>{display(line.outgoingQty)} <small>{line.unitSnapshot}</small></strong></div> : <label className="stock-outgoing-input"><span>Stok keluar</span><div>
          <button type="button" disabled={line.outgoingQty === 0} onClick={() => setOutgoing(line, line.outgoingQty - quantityStep(line.unitSnapshot))} aria-label={`Kurangi stok keluar ${line.itemNameSnapshot}`}><Minus size={15} /></button>
          <input type="number" min="0" step={quantityStep(line.unitSnapshot)} inputMode={quantityInputMode(line.unitSnapshot)} value={line.outgoingQty} aria-label={`Stok keluar ${line.itemNameSnapshot}`} aria-describedby={excess > 0 ? warningId : undefined} onFocus={(event) => event.currentTarget.select()} onKeyDown={(event) => blockInvalidQuantityKey(event, line.unitSnapshot)} onChange={(event) => setOutgoing(line, Number(event.target.value))} />
          <button type="button" onClick={() => setOutgoing(line, line.outgoingQty + quantityStep(line.unitSnapshot))} aria-label={`Tambah stok keluar ${line.itemNameSnapshot}`}><Plus size={15} /></button>
        </div></label>}
        <div className="stock-figure stock-ending"><span>Stok akhir</span><output aria-live="polite">{display(ending)} <small>{line.unitSnapshot}</small></output></div>
        {excess > 0 && <p id={warningId} className="stock-warning" role="status"><AlertTriangle size={16} /><span>Melebihi stok sistem {display(excess)} {line.unitSnapshot}. {readOnly ? 'Stok akhir dicatat 0.' : 'Periksa lagi jumlahnya. Bila benar, jumlah tetap dicatat, stok akhir menjadi 0, dan Management akan memeriksanya.'}</span></p>}
      </article>;
    })}</div>
    {!visible.length && <div className="stock-empty"><p>{lines.length ? 'Tidak ada barang yang cocok dengan pencarian atau filter.' : 'Belum ada barang dalam laporan ini.'}</p>{lines.length > 0 && <button type="button" className="button button-secondary" onClick={() => onFiltersChange(emptyInventoryFilters)}>Tampilkan semua barang</button>}</div>}
  </div>;
}
