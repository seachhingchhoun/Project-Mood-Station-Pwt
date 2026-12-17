import { useState } from 'react';
import saveIcon from '../../assets/sales-today/save.svg';
import sendIcon from '../../assets/sales-today/send.svg';
import { formatRupiah, type SalesMenuItem } from '../../pages/salesTodayData';

interface Props {
  rows: { item: SalesMenuItem; qty: number }[];
  totalPcs: number;
  totalRevenue: number;
}

export function SoldReportCard({ rows, totalPcs, totalRevenue }: Props) {
  const [note, setNote] = useState('');
  return <section className="st-glass st-report">
    <div className="st-report-head">
      <div>
        <h2>Report Terjual Hari Ini</h2>
        <p>Rekap otomatis barang terjual</p>
      </div>
      <span className="st-pcs-pill">{totalPcs} Pcs</span>
    </div>
    <div className="st-report-list">
      {rows.map(({ item, qty }) => <div key={item.id} className="st-report-row">
        <div>
          <div className="st-report-name">{item.name}</div>
          <div className="st-report-detail">{qty} pcs × {formatRupiah(item.price)}</div>
        </div>
        <div className="st-report-name">{formatRupiah(qty * item.price)}</div>
      </div>)}
    </div>
    <div className="st-report-footer">
      <div className="st-total-box">
        <span>Total Pendapatan Hari Ini</span>
        <strong>{formatRupiah(totalRevenue)}</strong>
      </div>
      <textarea className="st-notes" rows={2} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Catatan penjualan"
        placeholder="Tambahkan catatan penjualan (contoh: selisih kas, promo, atau stok habis)..." />
      <div className="st-actions">
        <button type="button" className="st-btn st-btn-secondary"><img src={saveIcon} alt="" width={18} height={18} /><span>Simpan Draf</span></button>
        <button type="button" className="st-btn st-btn-primary"><img src={sendIcon} alt="" width={18} height={18} /><span>Kirim Laporan</span></button>
      </div>
    </div>
  </section>;
}
