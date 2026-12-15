import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { SummaryShift } from '../../pages/managementSummaryData';

export function SummaryShiftCard({ shift: s }: { shift: SummaryShift }) {
  return <article className={`st-sh-card is-${s.tone}`}>
    <div className="st-sh-text"><strong>{s.name}</strong><span>{s.staff}</span></div>
    <div className="st-sh-side">
      <span className="st-sh-badge">{s.label}</span>
      {s.tone !== 'empty' && <Link to="/manajemen-detail-laporan-shift" className="st-sh-link">Detail<ChevronRight size={14} aria-hidden /></Link>}
    </div>
  </article>;
}
