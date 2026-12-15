import { Archive, BarChart3, Boxes, ClipboardCheck, History, LayoutDashboard, LogOut, ReceiptText, Settings } from 'lucide-react';
import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import '@fontsource-variable/plus-jakarta-sans';
import '../sales-today.css';
import '../glass.css';
import { useAuth } from '../auth';
import { GlassNavbar } from './sales-today/GlassNavbar';
import type { NavItem } from './sales-today/NavDrawer';

function pageTitle(pathname: string) {
  if (/^\/reports\/\d+/.test(pathname)) return 'Detail laporan shift';
  if (pathname.startsWith('/reports')) return 'Laporan shift';
  if (pathname.startsWith('/management/inventory-operations')) return 'Stok & pembelian';
  if (pathname.startsWith('/management/master')) return 'Master data';
  if (pathname.startsWith('/management/audit')) return 'Audit log';
  if (pathname.startsWith('/management')) return 'Ringkasan cafe';
  return 'Dashboard';
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const isManagement = user?.role === 'MANAGEMENT';
  const home = isManagement ? '/management' : '/staff';

  const onReport = /^\/reports\/\d+/.test(pathname);
  const invTab = new URLSearchParams(search).get('tab') === 'inventory';
  const staffItems: NavItem[] = [
    { to: '/staff', label: 'Dashboard', Icon: LayoutDashboard, active: pathname === '/staff' },
    { to: '/staff?go=sales', label: 'Penjualan', Icon: ReceiptText, active: onReport && !invTab },
    { to: '/staff?go=inventory', label: 'Inventori', Icon: Archive, active: onReport && invTab },
  ];
  const items: NavItem[] = !isManagement ? staffItems : [
    { to: home, label: isManagement ? 'Ringkasan' : 'Dashboard', Icon: BarChart3 },
    { to: '/reports', label: 'Laporan shift', Icon: ClipboardCheck, end: false },
    ...(isManagement ? [
      { to: '/management/inventory-operations', label: 'Stok & pembelian', Icon: Boxes },
      { to: '/management/master', label: 'Master data', Icon: Settings },
      { to: '/management/audit', label: 'Audit log', Icon: History },
    ] : []),
  ];

  const signOut = () => { logout(); navigate('/login'); };
  const footer = <div className="glass-profile">
    <div className="glass-profile-text"><strong>{user?.fullName}</strong><span>{isManagement ? 'Manajemen' : 'Staff shift'}</span></div>
    <button type="button" className="glass-logout" onClick={signOut}><LogOut size={16} aria-hidden /> Keluar</button>
  </div>;

  return <div className="st-page glass-app">
    <a className="skip-link" href="#main-content">Lewati ke konten utama</a>
    <div className="glass-container">
      <GlassNavbar storeName={onReport && !isManagement ? (invTab ? 'Inventori' : 'Penjualan') : pageTitle(pathname)} items={items} footer={footer} />
      <main className="main-content" id="main-content" tabIndex={-1}>{children}</main>
    </div>
  </div>;
}
