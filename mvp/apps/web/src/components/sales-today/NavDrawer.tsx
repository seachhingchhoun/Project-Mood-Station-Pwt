import { useEffect, type ComponentType, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Archive, LayoutDashboard, ReceiptText, X } from 'lucide-react';
import logo from '../../assets/sales-today/logo.jpg';

export interface NavItem { to: string; label: string; Icon: ComponentType<{ size?: number; strokeWidth?: number; 'aria-hidden'?: boolean }>; end?: boolean; active?: boolean }

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard-staff', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/penjualan-hari-ini', label: 'Penjualan', Icon: ReceiptText },
  { to: '/inventori-bahan-stok', label: 'Inventori', Icon: Archive },
];

interface Props {
  open: boolean;
  onClose: () => void;
  items?: NavItem[];
  footer?: ReactNode;
  label?: string;
}

export function NavDrawer({ open, onClose, items = NAV_ITEMS, footer, label = 'Navigasi Staff' }: Props) {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return <div className={`st-drawer-root${open ? ' is-open' : ''}`} aria-hidden={!open}>
    <div className="st-drawer-backdrop" onClick={onClose} />
    <nav className="st-drawer" id="st-nav-drawer" aria-label={label} role="dialog" aria-modal="true">
      <div className="st-drawer-head">
        <div className="st-drawer-brand">
          <img className="st-drawer-logo" src={logo} alt="" />
          <span className="st-drawer-title">Mood Station Cafe</span>
        </div>
        <button type="button" className="st-drawer-close" aria-label="Tutup menu navigasi" onClick={onClose} tabIndex={open ? 0 : -1}><X size={18} strokeWidth={2.2} /></button>
      </div>
      <ul className="st-drawer-list">
        {items.map(({ to, label, Icon, end, active: forced }) => {
          const active = forced !== undefined ? forced : end === false ? pathname === to || pathname.startsWith(to + '/') : pathname === to;
          return <li key={to}>
            <Link to={to} className={`st-drawer-item${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined} onClick={onClose} tabIndex={open ? 0 : -1}>
              <Icon size={18} strokeWidth={2} aria-hidden />
              <span>{label}</span>
            </Link>
          </li>;
        })}
      </ul>
      {footer}
    </nav>
  </div>;
}
