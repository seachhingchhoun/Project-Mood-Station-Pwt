import type { InventoryItem, InventoryTone } from '../../pages/inventoryStockData';
import { LOW_STOCK_THRESHOLD } from '../../pages/inventoryStockData';
import { QuantityStepper } from './QuantityStepper';

interface Props {
  label: string;
  icon: string;
  itemIcon: string;
  tone: InventoryTone;
  items: InventoryItem[];
  used: Record<string, number>;
  onUsedChange: (id: string, used: number) => void;
}

export function InventoryCategoryCard({ label, icon, itemIcon, tone, items, used, onUsedChange }: Props) {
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
        const qty = used[item.id] ?? 0;
        const closing = item.openingStock - qty;
        return <article key={item.id} className="st-menu-row">
          <div className="st-menu-info">
            <span className={`st-icon-box st-icon-40 st-tone-${tone}`}><img src={itemIcon} alt="" width={18} height={18} /></span>
            <div className="st-menu-text">
              <h3>{item.name}</h3>
              <p>Stok Awal: {item.openingStock} pcs</p>
            </div>
          </div>
          <div className="st-menu-control">
            <QuantityStepper name={item.name} labelNoun=" pemakaian" qty={qty} onChange={(next) => onUsedChange(item.id, Math.min(item.openingStock, Math.max(0, next)))} />
            <span className={`st-menu-total inv-stock-end${closing <= LOW_STOCK_THRESHOLD ? ' is-low' : ''}`}>Stok Akhir: {closing} pcs</span>
          </div>
        </article>;
      })}
    </div>
  </section>;
}
