import { Ban, Clock3, Coffee, KeyRound, Package, Pencil, Plus, RotateCcw, Save, Search, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorState, LoadingState, PageHeader, currency, shiftLabel } from '../components/Ui';
import { blockInvalidQuantityKey, normalizeQuantity, quantityInputMode, quantityStep } from '../quantity';
import type { InventoryItem, MenuItem, Role, Shift, User } from '../types';

type Tab = 'menus' | 'inventory' | 'users' | 'shifts';
type StatusFilter = 'all' | 'active' | 'inactive';
interface MasterUser extends User { isActive: boolean }
interface MasterData { users: MasterUser[]; shifts: Shift[]; menus: MenuItem[]; inventoryItems: InventoryItem[] }

const tabs: Array<{ id: Tab; label: string; icon: typeof Coffee }> = [
  { id: 'menus', label: 'Menu', icon: Coffee },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'users', label: 'Akun', icon: Users },
  { id: 'shifts', label: 'Shift', icon: Clock3 },
];

export function MasterDataPage() {
  const [data, setData] = useState<MasterData | null>(null);
  const [tab, setTab] = useState<Tab>('menus');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [queries, setQueries] = useState<Record<Tab, string>>({ menus: '', inventory: '', users: '', shifts: '' });
  const query = queries[tab];
  const setQuery = (value: string) => setQueries((current) => ({ ...current, [tab]: value }));
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [error, setError] = useState('');
  const load = useCallback(() => api<MasterData>('/master').then(setData).catch((reason) => setError(reason.message)), []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setSelectedId(null); setFormOpen(tab === 'shifts'); setStatusFilter('all'); setError(''); }, [tab]);
  if (!data) return error ? <ErrorState message={error} onRetry={() => void load()} /> : <LoadingState label="Memuat master data…" />;

  const list = tab === 'menus' ? data.menus : tab === 'inventory' ? data.inventoryItems : tab === 'users' ? data.users : data.shifts;
  const visibleList = list.filter((item) => matchesMasterQuery(item, query) && (tab === 'shifts' || statusFilter === 'all' || ('isActive' in item && item.isActive === (statusFilter === 'active'))));
  const selected = list.find((item) => item.id === selectedId);
  const selectTab = (next: Tab) => setTab(next);
  const revealForm = (id: number | null) => {
    setSelectedId(id);
    setFormOpen(true);
    window.setTimeout(() => document.querySelector('.master-form-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };
  const saved = async () => { await load(); };

  return <div className="page-wrap">
    <PageHeader eyebrow="Pusat data operasional" title="Master data" description="Cari dan perbarui sumber data form laporan. Snapshot laporan lama tetap tidak berubah." />
    <div className="master-tabs">{tabs.map((item) => { const Icon = item.icon; return <button type="button" key={item.id} className={tab === item.id ? 'active' : ''} aria-pressed={tab === item.id} onClick={() => selectTab(item.id)}><Icon size={17} />{item.label}</button>; })}</div>
    <div className="master-layout">
      <section className="panel master-list-panel">
        <div className="section-heading"><div><span className="context-label">{tabs.find((item) => item.id === tab)?.label}</span><h2>{visibleList.length} dari {list.length} data</h2></div>{tab !== 'shifts' && <button className="button button-secondary" onClick={() => revealForm(null)}><Plus size={16} /> Data baru</button>}</div>
        <div className="master-list-controls"><label className="master-search"><Search size={17} /><span className="sr-only">Cari master data</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Cari ${tabs.find((item) => item.id === tab)?.label.toLowerCase()}…`} /></label>{tab !== 'shifts' && <label className="master-status-filter"><span className="sr-only">Filter status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}><option value="all">Semua status</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option></select></label>}</div>
        {tab === 'menus' && <MenuList items={visibleList as MenuItem[]} selectedId={selectedId} onEdit={revealForm} />}
        {tab === 'inventory' && <InventoryList items={visibleList as InventoryItem[]} selectedId={selectedId} onEdit={revealForm} />}
        {tab === 'users' && <UserList items={visibleList as MasterUser[]} selectedId={selectedId} onEdit={revealForm} />}
        {tab === 'shifts' && <ShiftList items={visibleList as Shift[]} onEdit={revealForm} />}
        {!visibleList.length && <div className="empty-state">Tidak ada data yang cocok dengan pencarian.</div>}
      </section>
      <aside className="panel master-form-panel">
        {!formOpen && <div className="master-form-empty"><Pencil size={24} /><strong>Pilih data yang ingin diubah</strong><span>Atau tekan “Data baru” untuk menambahkan data operasional.</span></div>}
        {formOpen && tab === 'menus' && <MenuForm key={`menu-${selectedId}-${(selected as MenuItem | undefined)?.isActive}`} value={selected as MenuItem | undefined} onSaved={saved} />}
        {formOpen && tab === 'inventory' && <InventoryForm key={`inventory-${selectedId}-${(selected as InventoryItem | undefined)?.isActive}`} value={selected as InventoryItem | undefined} onSaved={saved} />}
        {formOpen && tab === 'users' && <UserForm key={`user-${selectedId}-${(selected as MasterUser | undefined)?.isActive}`} value={selected as MasterUser | undefined} onSaved={saved} />}
        {formOpen && tab === 'shifts' && <ShiftForm key={`shift-${selectedId}`} value={(selected as Shift | undefined) || data.shifts[0]} onSaved={saved} />}
      </aside>
    </div>
  </div>;
}

function MenuList({ items, selectedId, onEdit }: { items: MenuItem[]; selectedId: number | null; onEdit: (id: number) => void }) {
  return <div className="master-list">{items.map((item) => <button type="button" key={item.id} className={selectedId === item.id ? 'selected' : ''} aria-pressed={selectedId === item.id} onClick={() => onEdit(item.id)}><span className="master-icon"><Coffee size={17} /></span><span><strong>{item.name}</strong><small>{item.code} · {item.category} · {currency(item.price)}</small></span><State active={item.isActive} /><Pencil size={15} /></button>)}</div>;
}
function InventoryList({ items, selectedId, onEdit }: { items: InventoryItem[]; selectedId: number | null; onEdit: (id: number) => void }) {
  return <div className="master-list">{items.map((item) => <button type="button" key={item.id} className={selectedId === item.id ? 'selected' : ''} aria-pressed={selectedId === item.id} onClick={() => onEdit(item.id)}><span className="master-icon"><Package size={17} /></span><span><strong>{item.name}</strong><small>{item.code} · {item.unit} · minimum {item.minimumStock}</small></span><State active={item.isActive} /><Pencil size={15} /></button>)}</div>;
}
function UserList({ items, selectedId, onEdit }: { items: MasterUser[]; selectedId: number | null; onEdit: (id: number) => void }) {
  return <div className="master-list">{items.map((item) => <button type="button" key={item.id} className={selectedId === item.id ? 'selected' : ''} aria-pressed={selectedId === item.id} onClick={() => onEdit(item.id)}><span className="master-icon"><Users size={17} /></span><span><strong>{item.fullName}</strong><small>{item.email} · {item.role}</small></span><State active={item.isActive} /><Pencil size={15} /></button>)}</div>;
}
function ShiftList({ items, onEdit }: { items: Shift[]; onEdit: (id: number) => void }) {
  return <div className="master-list">{items.map((item) => <button key={item.id} onClick={() => onEdit(item.id)}><span className="master-icon"><Clock3 size={17} /></span><span><strong>{shiftLabel(item.name)}</strong><small>{item.startTime}–{item.endTime} · grace {item.deadlineMinutes} menit</small></span><span className="status status-recorded">Aktif</span><Pencil size={15} /></button>)}</div>;
}

function MenuForm({ value, onSaved }: { value?: MenuItem; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({ code: value?.code || '', name: value?.name || '', category: value?.category || '', price: value?.price || 0, commissionPerUnit: value?.commissionPerUnit || 0, isActive: value?.isActive ?? true });
  return <MasterForm title={value ? 'Edit menu' : 'Menu baru'} onSubmit={async () => { await save(`/master/menus${value ? `/${value.id}` : ''}`, value ? 'PUT' : 'POST', form); await onSaved(); }} statusAction={value ? statusAction(value.isActive, 'menu', async () => { await save(`/master/menus/${value.id}`, 'PUT', { ...form, isActive: !value.isActive }); await onSaved(); }) : undefined}>
    <Field label="Kode"><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></Field>
    <Field label="Nama menu"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
    <Field label="Kategori"><input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></Field>
    <Field label="Harga"><input required type="number" min="0" step="100" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} /></Field>
    <Field label="Komisi per item"><input required type="number" min="0" step="100" value={form.commissionPerUnit} onChange={(e) => setForm({ ...form, commissionPerUnit: Number(e.target.value) })} /></Field>
  </MasterForm>;
}

function InventoryForm({ value, onSaved }: { value?: InventoryItem; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({ code: value?.code || '', name: value?.name || '', category: value?.category || '', unit: value?.unit || 'pcs', minimumStock: value?.minimumStock || 0, varianceTolerance: value?.varianceTolerance || 0, isActive: value?.isActive ?? true });
  return <MasterForm title={value ? 'Edit inventory' : 'Barang baru'} onSubmit={async () => { await save(`/master/inventory${value ? `/${value.id}` : ''}`, value ? 'PUT' : 'POST', form); await onSaved(); }} statusAction={value ? statusAction(value.isActive, 'barang', async () => { await save(`/master/inventory/${value.id}`, 'PUT', { ...form, isActive: !value.isActive }); await onSaved(); }) : undefined}>
    <Field label="Kode"><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></Field>
    <Field label="Nama barang"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
    <Field label="Kategori"><input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></Field>
    <Field label="Satuan"><input required value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value, minimumStock: normalizeQuantity(form.minimumStock, e.target.value), varianceTolerance: normalizeQuantity(form.varianceTolerance, e.target.value) })} /></Field>
    <Field label="Stok minimum"><input required type="number" inputMode={quantityInputMode(form.unit)} min="0" step={quantityStep(form.unit)} value={form.minimumStock} onKeyDown={(event) => blockInvalidQuantityKey(event, form.unit)} onChange={(e) => setForm({ ...form, minimumStock: normalizeQuantity(Number(e.target.value), form.unit) })} /></Field>
    <Field label="Toleransi selisih"><input required type="number" inputMode={quantityInputMode(form.unit)} min="0" step={quantityStep(form.unit)} value={form.varianceTolerance} onKeyDown={(event) => blockInvalidQuantityKey(event, form.unit)} onChange={(e) => setForm({ ...form, varianceTolerance: normalizeQuantity(Number(e.target.value), form.unit) })} /></Field>
  </MasterForm>;
}

function UserForm({ value, onSaved }: { value?: MasterUser; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({ fullName: value?.fullName || '', email: value?.email || '', role: value?.role || 'STAFF' as Role, isActive: value?.isActive ?? true, password: '' });
  const { user } = useAuth();
  return <><MasterForm title={value ? 'Edit akun' : 'Akun baru'} onSubmit={async () => { const body = { ...form, password: form.password || undefined }; const result = await api<{ temporaryPassword?: string }>(`/master/users${value ? `/${value.id}` : ''}`, { method: value ? 'PUT' : 'POST', body: JSON.stringify(body) }); await onSaved(); return result.temporaryPassword ? `Akun dibuat. Password sementara: ${result.temporaryPassword} — salin sekarang, password ini tidak akan ditampilkan lagi.` : undefined; }} statusAction={value ? statusAction(value.isActive, 'akun', async () => { await save(`/master/users/${value.id}`, 'PUT', { fullName: form.fullName, email: form.email, role: form.role, isActive: !value.isActive }); await onSaved(); }) : undefined}>
    <Field label="Nama lengkap"><input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
    <Field label="Email"><input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
    <Field label="Role"><select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}><option value="STAFF">Staff</option><option value="MANAGEMENT">Management</option></select></Field>
    {!value && <Field label="Password sementara (opsional)"><input minLength={10} type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Kosongkan agar dibuat otomatis" /></Field>}
  </MasterForm>{value && value.id !== user?.id && <ResetPassword account={value} onSaved={onSaved} />}</>;
}

function ResetPassword({ account, onSaved }: { account: MasterUser; onSaved: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [error, setError] = useState('');
  const reset = async () => {
    setSaving(true); setError(''); setTemporaryPassword('');
    try {
      const result = await api<{ temporaryPassword: string }>(`/master/users/${account.id}/reset-password`, { method: 'POST' });
      setTemporaryPassword(result.temporaryPassword); setConfirming(false);
      await onSaved();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Password gagal direset.'); }
    finally { setSaving(false); }
  };
  return <div className="master-status-action reset-password-box">
    {error && <div className="alert alert-error" role="alert">{error}</div>}
    {temporaryPassword && <div className="alert alert-success reset-password-result" role="status"><span>Password sementara untuk {account.email}:</span><code>{temporaryPassword}</code><span>Salin sekarang. Password ini hanya ditampilkan satu kali dan wajib diganti saat login berikutnya.</span></div>}
    {!confirming
      ? <><div><strong>Lupa password</strong><span>Buat password sementara baru untuk akun ini.</span></div><button type="button" className="button button-secondary" onClick={() => setConfirming(true)}><KeyRound size={16} />Reset password</button></>
      : <><div><strong>Reset password {account.fullName}?</strong><span>Password lama langsung tidak berlaku.</span></div><div className="master-confirm-actions"><button type="button" className="button button-secondary" onClick={() => setConfirming(false)}>Batal</button><button type="button" className="button button-danger" disabled={saving} onClick={() => void reset()}>{saving ? 'Mereset…' : 'Ya, reset password'}</button></div></>}
  </div>;
}

function ShiftForm({ value, onSaved }: { value: Shift; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({ name: value.name, startTime: value.startTime, endTime: value.endTime, crossesMidnight: value.crossesMidnight, deadlineMinutes: value.deadlineMinutes });
  return <MasterForm title={`Edit ${shiftLabel(value.name)}`} onSubmit={async () => { await save(`/master/shifts/${value.id}`, 'PUT', form); await onSaved(); }}>
    <Field label="Nama shift"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
    <Field label="Jam mulai"><input required type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></Field>
    <Field label="Jam selesai"><input required type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></Field>
    <Field label="Grace period (menit)"><input required type="number" min="0" max="1440" step="1" value={form.deadlineMinutes} onChange={(e) => setForm({ ...form, deadlineMinutes: Number(e.target.value) })} /></Field>
    <label className="toggle-field"><input type="checkbox" checked={form.crossesMidnight} onChange={(e) => setForm({ ...form, crossesMidnight: e.target.checked })} /><span>Melewati tengah malam</span></label>
  </MasterForm>;
}

interface StatusAction {
  label: string;
  description: string;
  confirmLabel: string;
  danger: boolean;
  onConfirm: () => Promise<void>;
}

function MasterForm({ title, onSubmit, statusAction: action, children }: { title: string; onSubmit: () => Promise<string | void>; statusAction?: StatusAction; children: ReactNode }) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const submit = async (event: FormEvent) => { event.preventDefault(); setSaving(true); setMessage(null); try { const success = await onSubmit(); setMessage({ ok: true, text: success || 'Perubahan berhasil disimpan.' }); } catch (reason) { setMessage({ ok: false, text: reason instanceof Error ? reason.message : 'Data gagal disimpan.' }); } finally { setSaving(false); } };
  const runStatusAction = async () => { if (!action) return; setSaving(true); setMessage(null); try { await action.onConfirm(); setMessage({ ok: true, text: action.danger ? 'Data dinonaktifkan dan tidak muncul pada input baru.' : 'Data diaktifkan kembali.' }); setConfirming(false); } catch (reason) { setMessage({ ok: false, text: reason instanceof Error ? reason.message : 'Status data gagal diubah.' }); } finally { setSaving(false); } };
  return <form className="master-form" onSubmit={submit}><div><span className="context-label">Form master</span><h2>{title}</h2><p>Perubahan berlaku untuk laporan baru berikutnya.</p></div>{message && <div className={`alert alert-${message.ok ? 'success' : 'error'}`} role={message.ok ? 'status' : 'alert'}>{message.text}</div>}<div className="master-fields">{children}</div><button className="button button-primary button-wide" disabled={saving}><Save size={17} />{saving ? 'Menyimpan…' : 'Simpan perubahan'}</button>{action && <div className={`master-status-action ${action.danger ? 'danger' : ''}`}>{!confirming ? <><div><strong>{action.label}</strong><span>{action.description}</span></div><button type="button" className="button button-secondary" onClick={() => setConfirming(true)}>{action.danger ? <Ban size={16} /> : <RotateCcw size={16} />}{action.label}</button></> : <><div><strong>Konfirmasi perubahan status</strong><span>Data lama dan riwayat laporan tidak akan dihapus.</span></div><div className="master-confirm-actions"><button type="button" className="button button-secondary" onClick={() => setConfirming(false)}>Batal</button><button type="button" className={`button ${action.danger ? 'button-danger' : 'button-primary'}`} onClick={() => void runStatusAction()} disabled={saving}>{action.confirmLabel}</button></div></>}</div>}</form>;
}
function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="master-field"><span>{label}</span>{children}</label>; }
function State({ active }: { active: boolean }) { return <span className={`status ${active ? 'status-recorded' : 'status-cancelled'}`}>{active ? 'Aktif' : 'Nonaktif'}</span>; }
async function save(path: string, method: 'POST' | 'PUT', body: object) { await api(path, { method, body: JSON.stringify(body) }); }
function statusAction(active: boolean, subject: string, onConfirm: () => Promise<void>): StatusAction {
  return active
    ? { label: `Nonaktifkan ${subject}`, description: `Sembunyikan ${subject} dari input baru tanpa menghapus histori.`, confirmLabel: 'Ya, nonaktifkan', danger: true, onConfirm }
    : { label: `Aktifkan kembali ${subject}`, description: `Tampilkan kembali ${subject} pada input operasional.`, confirmLabel: 'Aktifkan kembali', danger: false, onConfirm };
}
function matchesMasterQuery(item: MenuItem | InventoryItem | MasterUser | Shift, query: string) {
  const normalized = query.trim().toLocaleLowerCase('id-ID');
  if (!normalized) return true;
  const values = 'fullName' in item ? [item.fullName, item.email, item.role]
    : 'unit' in item ? [item.code, item.name, item.category, item.unit]
      : 'category' in item ? [item.code, item.name, item.category]
        : [item.name, item.startTime, item.endTime];
  return values.some((value) => String(value).toLocaleLowerCase('id-ID').includes(normalized));
}
