import { ChevronRight } from 'lucide-react';

export interface HistoryReportEntry { id: string; dateLabel: string; shiftLabel: string; status: string }
interface Props { entries: HistoryReportEntry[]; onOpen?: (id: string) => void }

export function HistoryReportList({ entries, onOpen }: Props) {
  return <div className="st-hist-list">
    {entries.map((e) => <button key={e.id} type="button" className="st-hist-card" onClick={() => onOpen?.(e.id)}>
      <span className="st-hist-text">
        <span className="st-hist-date">{e.dateLabel}</span>
        <span className="st-hist-title">{e.shiftLabel}</span>
        <span className="st-hist-sub">Lihat detail laporan</span>
      </span>
      <span className="st-hist-side">
        <span className="st-hist-pill">{e.status}</span>
        <ChevronRight size={18} aria-hidden />
      </span>
    </button>)}
  </div>;
}
