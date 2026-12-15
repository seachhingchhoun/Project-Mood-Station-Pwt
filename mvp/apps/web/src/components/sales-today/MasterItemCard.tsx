import { Coffee, Pencil, Utensils } from 'lucide-react';
import type { MasterItem } from '../../pages/managementMasterData';

export function MasterItemCard({ item, onEdit }: { item: MasterItem; onEdit?: (i: MasterItem) => void }) {
  const Icon = item.kind === 'food' ? Utensils : Coffee;
  return <article className="st-master-card">
    <div className="st-master-main">
      <span className="st-master-icon"><Icon size={16} aria-hidden /></span>
      <div className="st-master-text">
        <strong>{item.name}</strong>
        <span>{item.sub}</span>
      </div>
    </div>
    <div className="st-master-side">
      <span className={`st-master-badge${item.active ? '' : ' is-off'}`}>{item.active ? 'Aktif' : 'Nonaktif'}</span>
      <button type="button" className="st-master-edit" aria-label={`Ubah ${item.name}`} onClick={() => onEdit?.(item)}><Pencil size={14} aria-hidden /></button>
    </div>
  </article>;
}
