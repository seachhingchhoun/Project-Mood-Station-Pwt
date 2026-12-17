import { useEffect, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { ReportStatus, Shift, ShiftReport } from '../types';

export const currency = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
const jakarta = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', ...options });
export const formatDate = (value: string) => jakarta({ day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00+07:00`));
/** Laporan yang dikirim sistem saat shift berakhir dan belum dikoreksi staff. */
export const isAutoSubmitted = (report: ShiftReport) => report.status === 'RECORDED' && report.flags.some((flag) => flag.type === 'AUTO_SUBMITTED');
export const formatTime = (value: string) => jakarta({ hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value));
export const formatDateTime = (value: string) => `${jakarta({ day: '2-digit', month: 'short' }).format(new Date(value))} ${formatTime(value)}`;

/** Shift yang melewati tengah malam memakai dua tanggal, misalnya "14–15 Des 2026". */
/** Nama shift sudah dapat memuat kata "Shift", misalnya "Limited Hour - Shift 1". */
export const shiftLabel = (name: string) => /shift/i.test(name) ? name : `Shift ${name}`;

export function formatShiftDate(operationalDate: string, shift: Pick<Shift, 'crossesMidnight' | 'endTime'>) {
  if (!shift.crossesMidnight || shift.endTime === '00:00') return formatDate(operationalDate);
  const start = new Date(`${operationalDate}T00:00:00+07:00`);
  const end = new Date(start.getTime() + 86_400_000);
  const part = (date: Date, options: Intl.DateTimeFormatOptions) => jakarta(options).format(date);
  const endText = part(end, { day: '2-digit', month: 'short', year: 'numeric' });
  if (part(start, { year: 'numeric' }) !== part(end, { year: 'numeric' })) return `${formatDate(operationalDate)} – ${endText}`;
  if (part(start, { month: 'short' }) !== part(end, { month: 'short' })) return `${part(start, { day: '2-digit', month: 'short' })} – ${endText}`;
  return `${part(start, { day: '2-digit' })}–${endText}`;
}

export function StatusBadge({ status }: { status: ReportStatus }) {
  const labels: Record<ReportStatus, string> = { DRAFT: 'Belum dikirim', SUBMITTED: 'Dikirim', RECORDED: 'Tercatat', REOPENED: 'Perlu diperbaiki', CANCELLED: 'Dibatalkan' };
  return <span className={`status status-${status.toLowerCase()}`}>{labels[status]}</span>;
}

export function MetricCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <article className="metric-card"><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>;
}

export function PageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  useEffect(() => { document.title = `${title} | Mood Station`; }, [title]);
  return <header className="page-header"><div><span className="context-label">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{action}</header>;
}

export function LoadingState({ label = 'Memuat data…' }: { label?: string }) {
  return <div className="loading-state" role="status" aria-live="polite"><span className="spinner" aria-hidden="true" />{label}</div>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  useEffect(() => { document.title = 'Data belum dapat dimuat | Mood Station'; }, []);
  return <div className="error-state" role="alert"><AlertTriangle size={22} /><div><h1>Data belum dapat dimuat</h1><span>{message}</span></div>{onRetry && <button className="button button-secondary" type="button" onClick={onRetry}><RefreshCw size={16} /> Coba lagi</button>}</div>;
}

