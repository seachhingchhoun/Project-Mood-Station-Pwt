import type { StockCardData } from '../../pages/managementStockData';

interface Props {
  item: StockCardData;
  qty: string;
  onQty: (v: string) => void;
}

export function PurchaseRow({ item, qty, onQty }: Props) {
  return <article className="st-pur-row">
    <div className="st-pur-top">
      <div className="st-pur-name"><strong>{item.name}</strong><span>Stok: {item.value}</span></div>
    </div>
    <div className="st-pur-inputs">
      <input type="number" inputMode="numeric" min={0} value={qty} onChange={e => onQty(e.target.value)} placeholder="Qty" aria-label={`Jumlah ${item.name}`} />
    </div>
  </article>;
}
