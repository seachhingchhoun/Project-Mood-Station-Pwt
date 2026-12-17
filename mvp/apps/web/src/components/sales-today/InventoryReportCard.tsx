import { useState } from 'react';
import saveIcon from '../../assets/sales-today/save.svg';
import sendIcon from '../../assets/sales-today/send.svg';
import type { InventoryItem } from '../../pages/inventoryStockData';

interface Props {
  rows: { item: InventoryItem; used: number }[];
  totalPcs: number;
}

export function InventoryReportCard({ rows, totalPcs }: Props) {
  const [note, setNote] = useState('');
  return <section className="st-glass st-report">
    <div className="st-report-head">
      <div>
        <h2>Report Inventori Hari Ini</h2>
        <p>Rekap otomatis stok awal &amp; stok akhir</p>
      </div>
      <span className="st-pcs-pill">{totalPcs} pcs</span>
    </div>
    <div className="st-report-list">
      {rows.map(({ item, used }) => <div key={item.id} className="st-report-row">
        <div>
          <div className="st-report-name">{item.name}</div>
          <div className="st-report-detail">Awal {item.openingStock} pcs → Akhir {item.openingStock - used} pcs</div>
        </div>
        <span className="inv-used-badge">-{used} pcs</span>
      </div>)}
    </div>
    <div className="st-report-footer">
      <div className="st-total-box">
        <span>Total Barang Terpakai</span>
        <strong>{rows.length} Barang</strong>
      </div>
      <textarea className="st-notes" rows={2} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Catatan inventori"
        placeholder="Tambahkan catatan stok (contoh: susu bocor, perlu restok supplier)..." />
      <div className="st-actions">
        <button type="button" className="st-btn st-btn-secondary"><img src={saveIcon} alt="" width={18} height={18} /><span>Simpan Draf</span></button>
        <button type="button" className="st-btn st-btn-primary"><img src={sendIcon} alt="" width={18} height={18} /><span>Kirim Laporan</span></button>
      </div>
    </div>
  </section>;
}
