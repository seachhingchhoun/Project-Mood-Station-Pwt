import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { ThemeControl } from '../components/ThemeControl';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const passwordRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  if (user) return <Navigate to={user.role === 'MANAGEMENT' ? '/management' : '/staff'} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setLoading(true);
    try {
      const signedIn = await login(email, password);
      navigate(signedIn.role === 'MANAGEMENT' ? '/management' : '/staff');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Login gagal.');
    } finally { setLoading(false); }
  };

  const chooseAccount = (role: 'STAFF' | 'MANAGEMENT') => {
    setEmail(role === 'STAFF' ? 'staff@moodstation.local' : 'management@moodstation.local');
    setPassword('');
    passwordRef.current?.focus();
  };

  return <main className="login-page">
    <section className="login-story">
      <div className="login-brand"><img src="/brand/mood-station-logo.png" alt="Mood Station Cafe" /><b>Mood Station Cafe</b></div>
      <div className="story-content">
        <span className="context-label on-dark">Operasional 24 jam · 3 shift</span>
        <h2>Satu laporan akhir shift, semua angka tetap terjaga.</h2>
        <p>Catat penjualan dan stok dalam satu alur. Manajemen menerima rekap tanpa harus memeriksa setiap shift satu per satu.</p>
        <ul>
          <li><CheckCircle2 /> Satu staff menjadi penanggung jawab input</li>
          <li><CheckCircle2 /> Total dan stok akhir dihitung otomatis</li>
          <li><CheckCircle2 /> Data tidak biasa ditandai otomatis</li>
        </ul>
      </div>
      <div className="story-foot"><ShieldCheck size={18} /> LUNA POS tetap terpisah pada MVP</div>
    </section>
    <section className="login-panel">
      <form className="login-card" onSubmit={submit}>
        <div className="login-theme-row"><span>Tema tampilan</span><ThemeControl /></div>
        <div className="login-card-title"><img className="login-card-logo" src="/brand/mood-station-logo.png" alt="" /><div><span className="context-label">Selamat datang</span><h1>Masuk ke laporan shift</h1></div></div>
        <p>Gunakan akun yang dibuat oleh manajemen. Pilih jenis akun untuk mengisi email otomatis.</p>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <div className="account-shortcuts" aria-label="Pilih jenis akun">
          <button type="button" className={email === 'staff@moodstation.local' ? 'active' : ''} aria-pressed={email === 'staff@moodstation.local'} onClick={() => chooseAccount('STAFF')}>Staff</button>
          <button type="button" className={email === 'management@moodstation.local' ? 'active' : ''} aria-pressed={email === 'management@moodstation.local'} onClick={() => chooseAccount('MANAGEMENT')}>Management</button>
        </div>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" placeholder="nama@moodstation.local" required /></label>
        <label>Password<input ref={passwordRef} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required /></label>
        <button className="button button-primary button-wide" disabled={loading}>{loading ? 'Memeriksa…' : <>Masuk <ArrowRight size={18} /></>}</button>
      </form>
    </section>
  </main>;
}
