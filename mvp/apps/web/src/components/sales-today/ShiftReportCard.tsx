import { ChevronRight, TriangleAlert } from 'lucide-react';
import type { ShiftReport } from '../../pages/managementShiftData';

export function ShiftReportCard({ report: r }: { report: ShiftReport }) {
  const warn = r.status === 'Perlu Dicek';
  return <article className={`st-shift-card${r.issues > 0 ? ' has-issue' : ''}`}>
    <div className="st-shift-top">
      <div className="st-shift-head">
        <h3>{r.title}</h3>
        <p>{r.dateLabel}</p>
      </div>
      <span className={`st-shift-badge${warn ? ' is-warn' : ''}`}>{r.status}</span>
    </div>
    <div className="st-shift-mid">
      <div className="st-shift-who">
        <strong>{r.staff}</strong>
        <span>{r.timeLabel}</span>
      </div>
      <b className="st-shift-total">{r.total}</b>
    </div>
    <div className="st-shift-foot">
      {r.issues > 0
        ? <span className="st-shift-issue" aria-label={`${r.issues} data perlu diperiksa`}><TriangleAlert size={12} aria-hidden />{r.issues}</span>
        : <span className="st-shift-code">{r.code}</span>}
      <button type="button" className="st-shift-detail">Detail<ChevronRight size={14} aria-hidden /></button>
    </div>
  </article>;
}
