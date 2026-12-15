import { Pencil, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '../api';
import type { BeverageEntry, BeverageForecast } from '../types';
import { ForecastChart } from './ForecastChart';

const MAX_LISTED_MONTHS = 3;
const alphas = ['0.1', '0.2', '0.3', '0.4', '0.5', '0.6', '0.7', '0.8', '0.9'];
const number = (value: number, digits = 0) => value.toLocaleString('id-ID', { maximumFractionDigits: digits });
const monthDate = (month: string) => new Date(`${month}-01T00:00:00Z`);
const longMonth = (month: string) => new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(monthDate(month));
const shortMonth = (month: string) => new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(monthDate(month));

export function ForecastPanel({ refreshVersion }: { refreshVersion: number }) {
  const [alpha, setAlpha] = useState('auto');
  const [data, setData] = useState<BeverageForecast | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const requestRef = useRef(0);
  const load = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    try {
      const result = await api<BeverageForecast>(`/beverage-forecast?alpha=${alpha}`);
      if (request === requestRef.current) { setData(result); setError(''); }
    } catch (reason) {
      if (request === requestRef.current) setError(reason instanceof Error ? reason.message : 'Prakiraan gagal dimuat.');
    } finally { if (request === requestRef.current) setLoading(false); }
  }, [alpha]);
  useEffect(() => { void load(); }, [load, refreshVersion]);

  return <section className="forecast-panel panel" aria-labelledby="forecast-title" aria-busy={loading}>
    <div className="simple-section-heading">
      <h2 id="forecast-title">Prakiraan penjualan minuman</h2>
      <label className="forecast-alpha">Nilai α<select value={alpha} onChange={(event) => setAlpha(event.target.value)}><option value="auto">Otomatis (galat terkecil)</option>{alphas.map((value) => <option key={value} value={value}>{value.replace('.', ',')}</option>)}</select></label>
    </div>
    {error && <div className="alert alert-error" role="alert"><span>Prakiraan belum dapat dimuat. {error}</span><button type="button" className="text-button" onClick={() => void load()}>Coba lagi</button></div>}
    {!data ? !error && <p role="status">Memuat prakiraan…</p> : <>
      {data.ready && data.nextMonth && data.forecast !== null ? <>
        <div className="simple-totals forecast-figures">
          <div className="lead-total"><span>Perkiraan {longMonth(data.nextMonth)}</span><strong data-testid="forecast-value">{number(Math.round(data.forecast))} gelas</strong></div>
          <div><span>α digunakan</span><strong data-testid="forecast-alpha">{number(data.alpha!, 2)}</strong></div>
          <div><span>MAPE</span><strong data-testid="forecast-mape">{data.mape === null ? '–' : `${number(data.mape, 1)}%`}</strong></div>
          <div><span>MAE</span><strong data-testid="forecast-mae">{number(data.mae!, 1)} gelas</strong></div>
        </div>
        <ForecastChart history={data.history} nextMonth={data.nextMonth} forecast={data.forecast} />
      </> : <p className="forecast-empty">Prakiraan membutuhkan data minimal {data.minimumMonths} bulan. Baru ada {data.entries.length} bulan; tambahkan lewat formulir di bawah.</p>}
      {data.missingMonths.length > 0 && <p className="forecast-missing" role="status">{missingText(data.missingMonths)}</p>}
      <details className="simple-disclosure" open={!data.ready || undefined}>
        <summary>Kelola data bulanan <span>{data.entries.length} bulan</span></summary>
        <MonthlyEditor data={data} onChanged={load} />
      </details>
      <details className="simple-disclosure forecast-method">
        <summary>Cara menghitung</summary>
        <p>Metode <i>Single Exponential Smoothing</i> merata-ratakan penjualan sebelumnya, dengan bobot lebih besar untuk bulan terbaru.</p>
        <p className="forecast-formula">F₁ = A₁<br />Fₜ₊₁ = α · Aₜ + (1 − α) · Fₜ</p>
        <ul>
          <li><b>A</b> adalah penjualan aktual, <b>F</b> adalah prakiraan, dan <b>t</b> adalah urutan bulan.</li>
          <li><b>α</b> mendekati 1 membuat prakiraan cepat mengikuti bulan terakhir; mendekati 0 membuatnya lebih halus. Pilihan otomatis mencoba 0,1 sampai 0,9 dan memakai MSE terkecil.</li>
          <li><b>MAE</b> adalah rata-rata selisih dalam gelas, <b>MAPE</b> rata-rata selisih dalam persen. Keduanya dihitung mulai bulan ke-2.{data.mse !== null && <> MSE saat ini {number(data.mse, 1)}.</>}</li>
          <li>Data mencakup kategori Coffee, Non Coffee, Tea, Signature, dan Beverage, diisi oleh Management dan tidak diambil dari laporan shift.</li>
        </ul>
      </details>
    </>}
  </section>;
}

const missingText = (months: string[]) => {
  const listed = months.slice(0, MAX_LISTED_MONTHS).map(shortMonth).join(', ');
  const rest = months.length - MAX_LISTED_MONTHS;
  return `${months.length} bulan belum diisi: ${listed}${rest > 0 ? `, dan ${rest} bulan lainnya` : ''}. Perhitungan melewati bulan tersebut, jadi hasilnya bisa kurang tepat.`;
};

function MonthlyEditor({ data, onChanged }: { data: BeverageForecast; onChanged: () => Promise<void> }) {
  const empty = { month: '', qty: '', note: '' };
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState('');
  const qtyRef = useRef<HTMLInputElement>(null);
  const existing = data.entries.find((entry) => entry.month === form.month);
  const fitted = new Map(data.history.map((item) => [item.month, item.fitted]));

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const problem = validate(form, data.currentMonth);
    if (problem) { setMessage({ ok: false, text: problem }); return; }
    setSaving(true); setMessage(null);
    try {
      const result = await api<{ message: string }>(`/beverage-sales/${form.month}`, { method: 'PUT', body: JSON.stringify({ qtySold: Number(form.qty), note: form.note.trim() || undefined }) });
      setForm(empty); setMessage({ ok: true, text: `${longMonth(form.month)}: ${result.message}` });
      await onChanged();
    } catch (reason) { setMessage({ ok: false, text: reason instanceof Error ? reason.message : 'Data gagal disimpan.' }); }
    finally { setSaving(false); }
  };
  const edit = (entry: BeverageEntry) => {
    setForm({ month: entry.month, qty: String(entry.qtySold), note: entry.note || '' });
    setMessage(null); setDeleting('');
    qtyRef.current?.focus();
  };
  const remove = async (month: string) => {
    setSaving(true); setMessage(null);
    try {
      const result = await api<{ message: string }>(`/beverage-sales/${month}`, { method: 'DELETE' });
      setDeleting(''); setMessage({ ok: true, text: `${longMonth(month)}: ${result.message}` });
      if (form.month === month) setForm(empty);
      await onChanged();
    } catch (reason) { setMessage({ ok: false, text: reason instanceof Error ? reason.message : 'Data gagal dihapus.' }); }
    finally { setSaving(false); }
  };

  return <div className="monthly-editor">
    {message && <div className={`alert alert-${message.ok ? 'success' : 'error'}`} role={message.ok ? 'status' : 'alert'}>{message.text}</div>}
    <form className="monthly-form" noValidate onSubmit={save}>
      <label>Bulan<input type="month" name="month" max={data.currentMonth} value={form.month} placeholder="YYYY-MM" onChange={(event) => setForm({ ...form, month: event.target.value })} /></label>
      <label>Jumlah terjual (gelas)<input ref={qtyRef} type="number" name="qty" inputMode="numeric" min="0" step="1" value={form.qty} onChange={(event) => setForm({ ...form, qty: event.target.value })} /></label>
      <label className="monthly-note">Catatan (opsional)<input name="note" maxLength={255} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} /></label>
      <div className="monthly-form-actions">
        {(form.month || form.qty || form.note) && <button type="button" className="button button-secondary" onClick={() => { setForm(empty); setMessage(null); }}>Batal</button>}
        <button className="button button-primary" disabled={saving}>{saving ? 'Menyimpan…' : existing ? 'Perbarui data' : 'Simpan data'}</button>
      </div>
      {existing && <small>{longMonth(form.month)} sudah berisi {number(existing.qtySold)} gelas dan akan diperbarui.</small>}
    </form>
    {data.entries.length > 0 && <div className="table-wrap monthly-table" tabIndex={0} role="region" aria-label="Data penjualan minuman per bulan"><table>
      <thead><tr><th>Bulan</th><th className="align-right">Aktual</th><th className="align-right">Prakiraan</th><th>Catatan</th><th><span className="sr-only">Tindakan</span></th></tr></thead>
      <tbody>{data.entries.map((entry) => {
        const label = longMonth(entry.month);
        const fit = fitted.get(entry.month);
        return <tr key={entry.month} data-month={entry.month}>
          <td>{shortMonth(entry.month)}</td><td className="align-right">{number(entry.qtySold)}</td><td className="align-right">{fit == null ? '–' : number(Math.round(fit))}</td><td className="monthly-note-cell">{entry.note || '–'}</td>
          <td>{deleting === entry.month
            ? <div className="monthly-row-actions"><em>Hapus data ini?</em><button type="button" className="button button-danger" disabled={saving} onClick={() => void remove(entry.month)}>Ya, hapus</button><button type="button" className="button button-secondary" onClick={() => setDeleting('')}>Batal</button></div>
            : <div className="monthly-row-actions"><button type="button" className="icon-button" aria-label={`Ubah ${label}`} onClick={() => edit(entry)}><Pencil size={16} /></button><button type="button" className="icon-button" aria-label={`Hapus ${label}`} onClick={() => setDeleting(entry.month)}><Trash2 size={16} /></button></div>}</td>
        </tr>;
      })}</tbody>
    </table></div>}
  </div>;
}

function validate(form: { month: string; qty: string }, currentMonth: string) {
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(form.month)) return 'Pilih bulan yang akan diisi.';
  if (form.month > currentMonth) return 'Bulan mendatang belum dapat diisi.';
  if (!/^\d+$/.test(form.qty.trim())) return 'Isi jumlah terjual dengan bilangan bulat 0 atau lebih.';
  if (Number(form.qty) > 1_000_000) return 'Jumlah terjual maksimal 1.000.000 gelas.';
  return '';
}
