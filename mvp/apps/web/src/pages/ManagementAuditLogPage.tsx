import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import '@fontsource-variable/plus-jakarta-sans';
import '../sales-today.css';
import searchIcon from '../assets/sales-today/search.svg';
import { AuditEntryCard } from '../components/sales-today/AuditEntryCard';
import { GlassNavbar } from '../components/sales-today/GlassNavbar';
import { AUDIT_ENTRIES, AUDIT_KINDS, AUDIT_META } from './managementAuditData';

/** Manajemen — Audit Log (Figma, frame 390×1343,3). */
export function ManagementAuditLogPage() {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState(AUDIT_KINDS[0]);
  const needle = q.trim().toLowerCase();
  const filtered = !needle && kind === AUDIT_KINDS[0];
  const rows = AUDIT_ENTRIES.filter(e =>
    (kind === AUDIT_KINDS[0] || e.kind === kind) &&
    (!needle || `${e.title} ${e.sub} ${e.time}`.toLowerCase().includes(needle)));
  const shown = filtered ? AUDIT_META.total : rows.length;

  return <div className="st-page">
    <div className="st-container">
      <GlassNavbar storeName={AUDIT_META.title}
        action={<button type="button" className="st-refresh" aria-label="Muat ulang audit log"><RefreshCw size={18} aria-hidden /></button>} />
      <main className="st-main st-main--shift">
        <div className="st-title st-title--shift">
          <div className="st-eyebrow">{AUDIT_META.eyebrow}</div>
          <h1>{AUDIT_META.heading}</h1>
          <p>{AUDIT_META.description}</p>
        </div>

        <section className="st-audit-stats" aria-label="Ringkasan audit log">
          <div className="st-glass st-audit-stat is-first"><span>Aktivitas tersimpan</span><b>{AUDIT_META.total}</b><small>200 terbaru maks</small></div>
          <div className="st-glass st-audit-stat"><span>Pelaku tercatat</span><b className="t-dark">3</b><small>akun dan sistem</small></div>
          <div className="st-glass st-audit-stat"><span>Hasil pencarian</span><b className="t-teal">{shown}</b><small>aktivitas tampil</small></div>
        </section>

        <section className="st-glass st-shift-panel" aria-label="Daftar aktivitas audit">
          <div className="st-audit-filters">
            <label className="st-shift-search">
              <img src={searchIcon} alt="" />
              <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Cari pelaku, tindakan, atau waktu" aria-label="Cari audit log" />
            </label>
            <select className="st-shift-select st-audit-select" value={kind} onChange={e => setKind(e.target.value)} aria-label="Filter tindakan">
              {AUDIT_KINDS.map(o => <option key={o}>{o}</option>)}
            </select>
          </div>
          <p className="st-audit-count">{shown} dari {AUDIT_META.total} aktivitas</p>
          <div className="st-audit-list">
            {rows.map(e => <AuditEntryCard key={e.id} entry={e} />)}
            {rows.length === 0 && <p className="st-shift-empty">Tidak ada aktivitas yang cocok.</p>}
          </div>
        </section>
      </main>
    </div>
  </div>;
}
