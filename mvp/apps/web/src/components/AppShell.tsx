import { BarChart3, Boxes, ClipboardCheck, History, LogOut, Menu, Moon, Settings, Sun, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { useTheme } from '../theme';
import { ThemeControl } from './ThemeControl';

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { resolvedTheme, setPreference } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isManagement = user?.role === 'MANAGEMENT';
  const home = isManagement ? '/management' : '/staff';

  useEffect(() => {
    document.body.classList.toggle('nav-open', open);
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open) {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', closeWithEscape);
    return () => {
      document.body.classList.remove('nav-open');
      window.removeEventListener('keydown', closeWithEscape);
    };
  }, [open]);

  const signOut = () => { logout(); navigate('/login'); };
  const closeNavigation = () => {
    if (!open) return;
    setOpen(false);
    window.setTimeout(() => document.getElementById('main-content')?.focus(), 0);
  };
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Lewati ke konten utama</a>
      <header className="mobile-header">
        <Brand compact />
        <div className="mobile-header-actions">
          <button className="icon-button" onClick={() => setPreference(resolvedTheme === 'dark' ? 'light' : 'dark')} aria-label={`Gunakan tema ${resolvedTheme === 'dark' ? 'terang' : 'gelap'}`}>
            {resolvedTheme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button ref={menuButtonRef} className="icon-button" onClick={() => setOpen((value) => !value)} aria-label={open ? 'Tutup menu' : 'Buka menu'} aria-expanded={open}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`} aria-label="Navigasi utama">
        <Brand />
        <div className="workspace-context">
          <span>Workspace</span>
          <strong>Operasional 24 jam</strong>
          <small>3 shift · 1 laporan per shift</small>
        </div>
        <span className="nav-group-label">Menu utama</span>
        <nav className="side-nav" onClick={closeNavigation}>
          <NavLink to={home} end><BarChart3 size={19} /><span>Dashboard</span></NavLink>
          <NavLink to="/reports"><ClipboardCheck size={19} /><span>Laporan shift</span></NavLink>
          {isManagement && <NavLink to="/management/inventory-operations"><Boxes size={19} /><span>Stok & pembelian</span></NavLink>}
          {isManagement && <NavLink to="/management/master"><Settings size={19} /><span>Master data</span></NavLink>}
          {isManagement && <NavLink to="/management/audit"><History size={19} /><span>Audit log</span></NavLink>}
        </nav>
        <div className="sidebar-footer">
          <ThemeControl />
          <div className="sidebar-profile">
            <div className="avatar">{user?.fullName.split(' ').map((part) => part[0]).slice(0, 2).join('')}</div>
            <div><strong>{user?.fullName}</strong><span>{isManagement ? 'Manajemen' : 'Staff shift'}</span></div>
            <button className="icon-button" onClick={signOut} title="Keluar" aria-label="Keluar"><LogOut size={18} /></button>
          </div>
        </div>
      </aside>
      <main className="main-content" id="main-content" tabIndex={-1}>{children}</main>
      {open && <button className="sidebar-backdrop" aria-label="Tutup menu" onClick={() => setOpen(false)} />}
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return <div className={`brand ${compact ? 'brand-compact' : ''}`}><img className="brand-logo" src="/brand/mood-station-logo.png" alt="Mood Station Cafe" /><span><b>Mood Station</b><small>Operasional cafe · 24 jam</small></span></div>;
}

