import {
  LayoutDashboard,
  Zap,
  CalendarDays,
  ClipboardList,
  Leaf,
} from 'lucide-react';

import type { Page } from '../types/navigation.types';

interface SidebarProps {
  activePage: Page;
  onNavigate: (page: Page) => void;
}

const navigation = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
  },
  {
    id: 'smart-charging',
    label: 'Smart Charging',
    icon: Zap,
  },
  {
    id: 'reservations',
    label: 'Reservations',
    icon: CalendarDays,
  },
  {
    id: 'my-bookings',
    label: 'My Bookings',
    icon: ClipboardList,
  },
] as const;

export default function Sidebar({
  activePage,
  onNavigate,
}: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">
          <Zap size={24} />
        </div>

        <div>
          <strong>GreenCharge</strong>
          <span>EV charging planner</span>
        </div>
      </div>

      <div className="navigation-label">WORKSPACE</div>

      <nav className="navigation" aria-label="Main navigation">
        {navigation.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`nav-item ${
              activePage === id ? 'active' : ''
            }`}
            aria-current={
              activePage === id ? 'page' : undefined
            }
            onClick={() => onNavigate(id)}
          >
            <Icon size={19} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <Leaf size={20} />

        <div>
          <strong>Charge greener.</strong>
          <span>Powered by UK energy data</span>
        </div>
      </div>
    </aside>
  );
}