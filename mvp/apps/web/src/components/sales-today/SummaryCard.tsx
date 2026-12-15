import type { IconTone } from '../../pages/salesTodayData';

interface Props {
  label: string;
  icon: string;
  tone: IconTone;
  color: 'ink' | 'teal' | 'orange' | 'rose';
  value: string;
  caption: string;
  selected?: boolean;
  progress?: number;
  /** Varian dashboard: nilai 20/28, jarak 26px (14px bila ada progress). */
  compact?: boolean;
}

export function SummaryCard({ label, icon, tone, color, value, caption, selected, progress, compact }: Props) {
  return <div className={`st-glass st-summary st-c-${color}${selected ? ' is-selected' : ''}${progress !== undefined ? ' has-progress' : ''}${compact ? ' st-summary--compact' : ''}`}>
    <div className="st-summary-top">
      <span className="st-summary-label">{label}</span>
      <span className={`st-icon-box st-icon-36 st-tone-${tone}`}><img src={icon} alt="" width={18} height={18} /></span>
    </div>
    <div className="st-summary-body">
      <div className="st-summary-value">{value}</div>
      <div className="st-summary-caption">{caption}</div>
      {progress !== undefined && <div className="st-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
        <span style={{ width: `${progress}%` }} />
      </div>}
    </div>
  </div>;
}
