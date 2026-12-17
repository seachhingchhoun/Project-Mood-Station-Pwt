import { History, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { ErrorState, LoadingState } from '../components/Ui';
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

  return <div className="st-main st-main--shift audit-workspace">
    <div className="st-title st-title--shift">
      <div className="st-eyebrow">Keterlacakan</div>
      <h1>Audit log</h1>
      <p>Cari siapa yang mengubah data, tindakan yang dilakukan, dan kapan perubahan terjadi.</p>
    </div>

    <section className="st-audit-stats" aria-label="Ringkasan audit">
      <div className="st-glass st-audit-stat is-first"><span>Aktivitas tersimpan</span><b>{items.length}</b><small>200 terbaru maks</small></div>
      <div className="st-glass st-audit-stat"><span>Pelaku tercatat</span><b className="t-dark">{actorCount}</b><small>akun dan sistem</small></div>
      <div className="st-glass st-audit-stat"><span>Hasil pencarian</span><b className="t-teal">{filtered?.length || 0}</b><small>aktivitas tampil</small></div>
    </section>

    <section className="st-glass st-shift-panel" aria-label="Daftar aktivitas audit">
      <div className="st-audit-filters">
        <label className="st-shift-search"><Search size={18} aria-hidden /><span className="sr-only">Cari aktivitas</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari pelaku atau tindakan" /></label>
        <select className="st-shift-select st-audit-select" aria-label="Filter tindakan" value={action} onChange={(event) => setAction(event.target.value)}><option value="">Semua tindakan</option>{actions.map((value) => <option key={value} value={value}>{actionLabel[value] || value}</option>)}</select>
      </div>
      <p className="st-audit-count">{filtered?.length || 0} dari {items.length} aktivitas</p>
      <div className="st-audit-list">
        {filtered?.map((item) => <article key={item.id} className="st-audit-card">
          <div className="st-audit-icon-wrap"><span className="st-audit-icon"><History size={16} aria-hidden /></span></div>
          <div className="st-audit-text">
            <strong>{actionLabel[item.action] || item.action} {entityLabel[item.entityType.toUpperCase()] || item.entityType.replaceAll('_', ' ').toLowerCase()}</strong>
            <span>oleh {item.actorName || 'Sistem'}</span>
            <time dateTime={item.createdAt}>{formatTimestamp(item.createdAt)}</time>
          </div>
        </article>)}
        {!filtered?.length && <p className="st-shift-empty">Tidak ada aktivitas yang cocok dengan pencarian.</p>}
      </div>
    </section>
  </div>;
}
