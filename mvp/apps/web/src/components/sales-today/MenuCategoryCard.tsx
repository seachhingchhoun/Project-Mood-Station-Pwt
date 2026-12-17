import { formatRupiah, type IconTone, type SalesMenuItem } from '../../pages/salesTodayData';
import { QuantityStepper } from './QuantityStepper';

interface Props {
  label: string;
  icon: string;
  tone: IconTone;
  items: SalesMenuItem[];
  quantities: Record<string, number>;
  onQtyChange: (id: string, qty: number) => void;
}

export function MenuCategoryCard({ label, icon, tone, items, quantities, onQtyChange }: Props) {
  return <section className="st-category">
    <div className="st-category-head">
      <div className="st-category-title">
        <span className={`st-icon-box st-icon-28 st-tone-${tone}`}><img src={icon} alt="" width={14} height={14} /></span>
        <h3>{label}</h3>
      </div>
      <span className="st-count-pill">{items.length} item</span>
    </div>
    <div className="st-category-items">
      {items.map((item) => {
        const qty = quantities[item.id] ?? 0;
        return <article key={item.id} className="st-menu-row">
          <div className="st-menu-info">
            <span className={`st-icon-box st-icon-40 st-tone-${item.tone}`}><img src={item.icon} alt="" width={18} height={18} /></span>
            <div className="st-menu-text">
              <h3>{item.name}</h3>
              <p>{formatRupiah(item.price)}</p>
            </div>
          </div>
          <div className="st-menu-control">
            <QuantityStepper name={item.name} qty={qty} onChange={(next) => onQtyChange(item.id, Math.max(0, next))} />
            <span className={`st-menu-total${qty > 0 ? ' is-active' : ''}`}>Total {formatRupiah(qty * item.price)}</span>
          </div>
        </article>;
      })}
    </div>
  </section>;
}
