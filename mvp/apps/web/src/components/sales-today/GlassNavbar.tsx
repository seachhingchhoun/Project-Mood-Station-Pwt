import type { ReactNode } from 'react';
import { useState } from 'react';
import logo from '../../assets/sales-today/logo.jpg';
import menuIcon from '../../assets/sales-today/menu.svg';
import { NavDrawer, type NavItem } from './NavDrawer';

export function GlassNavbar({ storeName, action, items, footer }: { storeName: string; action?: ReactNode; items?: NavItem[]; footer?: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return <header className="st-header">
    <div className="st-glass st-navbar">
      <button type="button" className="st-round-btn st-round-btn-40" aria-label="Buka menu navigasi" aria-expanded={menuOpen} aria-controls="st-nav-drawer" onClick={() => setMenuOpen(true)}>
        <img src={menuIcon} alt="" width={20} height={20} />
      </button>
      <div className="st-navbar-title">{storeName}</div>
      {action ?? <div className="st-logo"><img src={logo} alt="Logo Mood Station Cafe" /></div>}
    </div>
    <NavDrawer open={menuOpen} onClose={() => setMenuOpen(false)} items={items} footer={footer} />
  </header>;
}
