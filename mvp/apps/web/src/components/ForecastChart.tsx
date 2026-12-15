import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

interface Props { history: { month: string; actual: number; fitted: number | null }[]; nextMonth: string; forecast: number }
interface Point { month: string; actual: number | null; fitted: number | null; isForecast: boolean }

const MARGIN = { top: 26, right: 26, bottom: 30, left: 50 };
const MIN_LABEL_GAP = 62;
const number = (value: number) => Math.round(value).toLocaleString('id-ID');
const monthLabel = (month: string, style: 'short' | 'long') => new Intl.DateTimeFormat('id-ID', { month: style, year: style === 'short' ? '2-digit' : 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`));
const monthIndex = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
const monthFromIndex = (index: number) => `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;

/** Langkah sumbu dibulatkan ke 1, 2, 2,5, atau 5 × 10ⁿ. */
function axisTicks(maximum: number) {
  const rough = Math.max(maximum, 4) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * magnitude).find((value) => value >= rough && Number.isInteger(value)) ?? 10 * magnitude;
  const ticks = [0];
  while (ticks.at(-1)! < maximum) ticks.push(ticks.at(-1)! + step);
  return ticks.length > 1 ? ticks : [0, step];
}

export function ForecastChart({ history, nextMonth, forecast }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(frameRef.current!);
    return () => observer.disconnect();
  }, []);

  // Satu titik untuk setiap bulan kalender, termasuk bulan yang datanya belum diisi.
  const first = monthIndex(history[0].month);
  const byMonth = new Map(history.map((item) => [item.month, item]));
  const points: Point[] = Array.from({ length: monthIndex(nextMonth) - first + 1 }, (_, offset) => {
    const month = monthFromIndex(first + offset);
    if (month === nextMonth) return { month, actual: null, fitted: forecast, isForecast: true };
    const item = byMonth.get(month);
    return { month, actual: item?.actual ?? null, fitted: item?.fitted ?? null, isForecast: false };
  });
  const last = points.length - 1;
  const height = width < 520 ? 230 : 280;
  const ticks = axisTicks(Math.max(...points.flatMap((point) => [point.actual ?? 0, point.fitted ?? 0])));
  const x = (index: number) => MARGIN.left + (index / last) * (width - MARGIN.left - MARGIN.right);
  const y = (value: number) => height - MARGIN.bottom - (value / ticks.at(-1)!) * (height - MARGIN.top - MARGIN.bottom);
  const path = (key: 'actual' | 'fitted') => points
    .flatMap((point, index) => point[key] === null ? [] : [`${x(index).toFixed(1)},${y(point[key]).toFixed(1)}`])
    .map((coordinate, index) => `${index ? 'L' : 'M'}${coordinate}`).join(' ');
  const labelEvery = Math.max(1, Math.ceil(MIN_LABEL_GAP / (x(1) - x(0))));

  const track = (event: PointerEvent<SVGSVGElement>) => {
    const position = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const ratio = (position - MARGIN.left) / (width - MARGIN.left - MARGIN.right);
    setActive(Math.min(last, Math.max(0, Math.round(ratio * last))));
  };
  const navigate = (event: KeyboardEvent) => {
    const target = { ArrowLeft: (active ?? last + 1) - 1, ArrowRight: (active ?? -1) + 1, Home: 0, End: last }[event.key];
    if (event.key === 'Escape') setActive(null);
    if (target === undefined) return;
    event.preventDefault();
    setActive(Math.min(last, Math.max(0, target)));
  };
  // Jumlah titik dapat berkurang setelah data dihapus, sementara indeks aktif masih milik data lama.
  const current = active !== null && active <= last ? points[active] : null;

  return <div className="forecast-chart">
    <ul className="chart-legend">
      <li><svg width="24" height="8" aria-hidden="true"><line className="chart-line-actual" x1="1" x2="23" y1="4" y2="4" /></svg>Penjualan aktual</li>
      <li><svg width="24" height="8" aria-hidden="true"><line className="chart-line-fitted" x1="1" x2="23" y1="4" y2="4" /></svg>Prakiraan SES</li>
    </ul>
    <div ref={frameRef} className="chart-frame" tabIndex={0} role="group" aria-label={`Grafik penjualan minuman per bulan dalam gelas. Prakiraan ${monthLabel(nextMonth, 'long')}: ${number(forecast)} gelas. Gunakan tombol panah untuk membaca tiap bulan.`} onKeyDown={navigate} onBlur={() => setActive(null)} style={{ height }}>
      {width > 0 && <svg width={width} height={height} aria-hidden="true" data-testid="forecast-chart" onPointerMove={track} onPointerDown={track} onPointerLeave={(event) => { if (event.pointerType === 'mouse') setActive(null); }}>
        {ticks.map((tick) => <g key={tick}><line className="chart-grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} /><text className="chart-axis chart-y-label" x={MARGIN.left - 9} y={y(tick) + 4} textAnchor="end">{number(tick)}</text></g>)}
        <text className="chart-axis" x={0} y={11}>gelas</text>
        {points.map((point, index) => (last - index) % labelEvery === 0 && <text key={point.month} className="chart-axis chart-x-label" x={x(index)} y={height - 8} textAnchor="middle">{monthLabel(point.month, 'short')}</text>)}
        {current && <line className="chart-crosshair" x1={x(active!)} x2={x(active!)} y1={MARGIN.top} y2={height - MARGIN.bottom} />}
        <path className="chart-line-actual" d={path('actual')} />
        <path className="chart-line-fitted" d={path('fitted')} />
        <circle className="chart-dot-fitted" data-testid="forecast-point" cx={x(last)} cy={y(forecast)} r={5} />
        <text className="chart-value" x={Math.min(x(last), width - 22)} y={y(forecast) - 12} textAnchor="middle">{number(forecast)}</text>
        {current?.actual != null && <circle className="chart-dot-actual" cx={x(active!)} cy={y(current.actual)} r={5} />}
        {current?.fitted != null && <circle className="chart-dot-fitted" cx={x(active!)} cy={y(current.fitted)} r={5} />}
      </svg>}
      {current && <div className={`chart-tooltip ${x(active!) > width / 2 ? 'tooltip-left' : ''}`} data-testid="forecast-tooltip" role="status" style={{ left: x(active!) }}>
        <b>{monthLabel(current.month, 'long')}</b>
        {!current.isForecast && <span><i className="key-actual" /><strong>{current.actual === null ? 'Belum diisi' : `${number(current.actual)} gelas`}</strong> aktual</span>}
        {current.fitted !== null && <span><i className="key-fitted" /><strong>{number(current.fitted)} gelas</strong> prakiraan</span>}
      </div>}
    </div>
  </div>;
}
