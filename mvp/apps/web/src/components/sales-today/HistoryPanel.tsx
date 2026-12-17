import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatRupiah } from '../../pages/salesTodayData';

/** Penjualan: qty × price. Inventori: detail + badge (mis. "-5 pcs"). */
export interface HistoryRow { name: string; qty?: number; price?: number; detail?: string; badge?: string }
interface Props {
  dateLabel: string;
  shiftLabel: string;
  rows: HistoryRow[];
  note: string;
  backTo: string;
  pillLabel?: string;
  totalLabel?: string;
  totalValue?: string;
}

export function HistoryPanel({ dateLabel, shiftLabel, rows, note, backTo, pillLabel, totalLabel = 'Total Hari Ini', totalValue }: Props) {
  const totalPcs = rows.reduce((s, r) => s + (r.qty ?? 0), 0);
  const total = rows.reduce((s, r) => s + (r.qty ?? 0) * (r.price ?? 0), 0);
  return <section className="st-history" aria-label="Riwayat 1 bulan">
    <div className="st-history-head">
      <Link to={backTo} className="st-history-back"><ArrowLeft size={14} aria-hidden /><span>Kembali</span></Link>
      <span className="st-history-pill">{pillLabel ?? `${totalPcs} Item`}</span>
    </div>
    <div className="st-history-shift">
      <p>{dateLabel}</p>
      <h3>{shiftLabel}</h3>
    </div>
    <div className="st-history-rows">
      {rows.map((r) => <div key={r.name} className="st-history-row">
        <div>
          <div className="st-report-name">{r.name}</div>
          <div className="st-report-detail">{r.detail ?? `${r.qty} pcs × ${formatRupiah(r.price ?? 0)}`}</div>
        </div>
        {r.badge ? <span className="inv-used-badge">{r.badge}</span> : <div className="st-report-name">{formatRupiah((r.qty ?? 0) * (r.price ?? 0))}</div>}
      </div>)}
    </div>
    <div className="st-history-total"><span>{totalLabel}</span><strong>{totalValue ?? formatRupiah(total)}</strong></div>
    <div className="st-history-note"><p>{note}</p></div>
  </section>;
}
