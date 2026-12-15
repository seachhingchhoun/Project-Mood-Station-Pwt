import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { ThemeControl } from '../components/ThemeControl';

const LAST_EMAIL_KEY = 'moodstation.lastEmail';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(() => localStorage.getItem(LAST_EMAIL_KEY) || '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  if (user) return <Navigate to={user.role === 'MANAGEMENT' ? '/management' : '/staff'} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setLoading(true);
    try {
      const signedIn = await login(email, password);
      localStorage.setItem(LAST_EMAIL_KEY, signedIn.email);
      navigate(signedIn.role === 'MANAGEMENT' ? '/management' : '/staff');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Login gagal.');
    } finally { setLoading(false); }
  };

  return <main className="login-page">
    <section className="login-story">
      <div className="login-brand"><img src="/brand/mood-station-logo.png" alt="Mood Station Cafe" /><b>Mood Station Cafe</b></div>
      <div className="story-content">
        <span className="context-label on-dark">Operasional 24 jam</span>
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
        <p>Gunakan akun yang dibuat oleh manajemen.</p>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" placeholder="nama@moodstation.local" autoFocus={!email} required /></label>
        <label>Password<input type="password" autoFocus={Boolean(email)} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required /></label>
        <button className="button button-primary button-wide" disabled={loading}>{loading ? 'Memeriksa…' : <>Masuk <ArrowRight size={18} /></>}</button>
        <button type="button" className="text-button login-help-toggle" aria-expanded={showHelp} aria-controls="login-help" onClick={() => setShowHelp((value) => !value)}>Lupa password?</button>
        {showHelp && <p id="login-help" className="login-help" role="status">Hubungi Management untuk mereset password lewat menu Master data → Akun. Anda akan menerima password sementara dan wajib menggantinya saat login berikutnya.</p>}
      </form>
    </section>
  </main>;
}
