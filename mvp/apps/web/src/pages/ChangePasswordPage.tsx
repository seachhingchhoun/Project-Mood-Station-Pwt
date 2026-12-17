import { ArrowRight, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import '@fontsource-variable/plus-jakarta-sans';
import '../sales-today.css';
import '../glass.css';

export function ChangePasswordPage() {
  const { user, changePassword, logout } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!user) return <Navigate to="/login" replace />;
  if (!user.mustChangePassword) return <Navigate to={user.role === 'MANAGEMENT' ? '/management' : '/staff'} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmation) return setError('Konfirmasi password baru belum sama.');
    setLoading(true);
    try {
      const updated = await changePassword(currentPassword, newPassword);
      navigate(updated.role === 'MANAGEMENT' ? '/management' : '/staff', { replace: true });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Password gagal diganti.');
    } finally { setLoading(false); }
  };

  const signOut = () => { logout(); navigate('/login', { replace: true }); };
  return <main className="password-page st-page glass-app">
    <form className="password-card panel" onSubmit={submit}>
      <div className="password-mark"><KeyRound size={24} /></div>
      <span className="context-label">Keamanan akun</span>
      <h1>Ganti password sementara</h1>
      <p>Akun <strong>{user.email}</strong> memakai password sementara. Buat password pribadi sebelum mengakses data operasional.</p>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <label>Password sementara<input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label>
      <label>Password baru<input type="password" autoComplete="new-password" minLength={10} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required /><small>Minimal 10 karakter dan berbeda dari password sementara.</small></label>
      <label>Ulangi password baru<input type="password" autoComplete="new-password" minLength={10} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required /></label>
      <button className="button button-primary button-wide" disabled={loading}>{loading ? 'Menyimpan…' : <>Simpan dan lanjut <ArrowRight size={17} /></>}</button>
      <button className="password-signout" type="button" onClick={signOut}><LogOut size={15} /> Keluar dan ganti akun</button>
      <div className="password-assurance"><ShieldCheck size={17} /><span>Password baru disimpan dalam bentuk hash, bukan teks asli.</span></div>
    </form>
  </main>;
}
