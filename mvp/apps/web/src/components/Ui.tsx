import { useEffect, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { ReportStatus } from '../types';

export const currency = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
export const formatDate = (value: string) => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00+07:00`));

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

