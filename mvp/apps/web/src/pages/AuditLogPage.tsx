import { History, Search, UserRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { ErrorState, LoadingState, PageHeader } from '../components/Ui';
import type { AuditLog } from '../types';

const actionLabel: Record<string, string> = {
  CREATE: 'Membuat', UPDATE: 'Memperbarui', UPDATE_DRAFT: 'Menyimpan draft', SUBMIT: 'Merekam laporan', AUTO_SUBMIT: 'Mengirim otomatis',
  REOPEN: 'Membuka kembali', CONFIRM: 'Mengonfirmasi', POST: 'Memposting', REVERSE: 'Membalikkan', IMPORT: 'Mengimpor', CHANGE_PASSWORD: 'Mengganti password',
  RESET_PASSWORD: 'Mereset password', ASSIGN: 'Mengalihkan', DELETE: 'Menghapus', CANCEL: 'Membatalkan', REACTIVATE: 'Mengaktifkan kembali',
};

const entityLabel: Record<string, string> = {
  SHIFT_REPORT: 'laporan shift', PURCHASE: 'pembelian', STOCK_ADJUSTMENT: 'penyesuaian stok',
  USER: 'akun', MENU_ITEM: 'menu', INVENTORY_ITEM: 'inventory', SHIFT: 'shift', BEVERAGE_SALES: 'data penjualan minuman',
};

const formatTimestamp = (value: string) => new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta',
}).format(new Date(value));

export function AuditLogPage() {
  const [items, setItems] = useState<AuditLog[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [action, setAction] = useState('');

  useEffect(() => {
    api<{ auditLogs: AuditLog[] }>('/audit-logs?limit=200')
      .then((result) => { setItems(result.auditLogs); setError(''); })
      .catch((reason) => setError(reason instanceof Error ? reason.message : 'Audit log gagal dimuat.'));
  }, []);

  const actions = useMemo(() => items ? [...new Set(items.map((item) => item.action))].sort() : [], [items]);
  const filtered = useMemo(() => items?.filter((item) => {
    const entity = entityLabel[item.entityType.toUpperCase()] || item.entityType;
    const text = `${actionLabel[item.action] || item.action} ${entity} ${item.actorName || 'System'} ${item.entityId || ''}`.toLowerCase();
    return text.includes(query.trim().toLowerCase()) && (!action || item.action === action);
  }), [items, query, action]);

  if (!items) return error ? <ErrorState message={error} onRetry={() => window.location.reload()} /> : <LoadingState label="Memuat audit log…" />;

  const actorCount = new Set(items.map((item) => item.actorUserId || `system-${item.actorName || 'system'}`)).size;

  return <div className="page-wrap audit-workspace">
    <PageHeader eyebrow="Keterlacakan" title="Audit log" description="Cari siapa yang mengubah data, tindakan yang dilakukan, dan kapan perubahan terjadi." />

    <section className="audit-summary" aria-label="Ringkasan audit">
      <div><span>Aktivitas tersimpan</span><strong>{items.length}</strong><small>200 terbaru maksimum</small></div>
      <div><span>Pelaku tercatat</span><strong>{actorCount}</strong><small>akun dan sistem</small></div>
      <div><span>Hasil pencarian</span><strong>{filtered?.length || 0}</strong><small>aktivitas tampil</small></div>
    </section>

    <section className="panel audit-ledger">
      <div className="audit-toolbar">
        <label className="audit-search"><Search size={18} /><span className="sr-only">Cari aktivitas</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari pelaku, objek, atau ID" /></label>
        <label><span>Tindakan</span><select value={action} onChange={(event) => setAction(event.target.value)}><option value="">Semua tindakan</option>{actions.map((value) => <option key={value} value={value}>{actionLabel[value] || value}</option>)}</select></label>
      </div>

      <div className="audit-result-line"><strong>{filtered?.length || 0}</strong> dari {items.length} aktivitas</div>
      {filtered?.length ? <div className="audit-rows">
        {filtered.map((item) => <article key={item.id}>
          <span className="audit-mark"><History size={16} /></span>
          <div className="audit-event"><strong>{actionLabel[item.action] || item.action} {entityLabel[item.entityType.toUpperCase()] || item.entityType.replaceAll('_', ' ').toLowerCase()}</strong><small>Objek ID {item.entityId ?? '—'}</small></div>
          <div className="audit-actor"><UserRound size={14} /><span>{item.actorName || 'Sistem'}</span></div>
          <time dateTime={item.createdAt}>{formatTimestamp(item.createdAt)}</time>
        </article>)}
      </div> : <div className="empty-state">Tidak ada aktivitas yang cocok dengan pencarian.</div>}
    </section>
  </div>;
}
