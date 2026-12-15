import { ClipboardCheck, Lock, PackagePlus, Pencil, Send } from 'lucide-react';
import type { AuditEntry } from '../../pages/managementAuditData';

const ICONS = { Menu: Pencil, Stok: PackagePlus, Laporan: Send, Sistem: Lock } as const;

export function AuditEntryCard({ entry }: { entry: AuditEntry }) {
  const Icon = ICONS[entry.kind] ?? ClipboardCheck;
  return <article className="st-audit-card">
    <div className="st-audit-icon-wrap"><span className="st-audit-icon"><Icon size={16} aria-hidden /></span></div>
    <div className="st-audit-text">
      <strong>{entry.title}</strong>
      <span>{entry.sub}</span>
      <time>{entry.time}</time>
    </div>
  </article>;
}
