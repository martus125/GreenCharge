import { useLanguage } from '../i18n/language';
import { LayoutDashboard, Zap, CalendarDays, ClipboardList, Leaf, Moon, Sun } from 'lucide-react';

import type { Page } from '../types/navigation.types';

interface SidebarProps {
  activePage: Page;
  onNavigate: (page: Page) => void;
  darkMode: boolean;
  onToggleTheme: () => void;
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

export default function Sidebar({ activePage, onNavigate, darkMode, onToggleTheme }: SidebarProps) {
  const { t, language, toggleLanguage } = useLanguage();
  const nextLanguage = language === 'en' ? 'pl' : 'en';
  const languageLabel = language === 'en' ? 'Switch to Polish' : 'Zmień język na angielski';
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">
          <Zap size={24} />
        </div>

        <div>
          <strong>GreenCharge</strong>
          <span>{t('EV charging planner')}</span>
        </div>
        <div className="sidebar-preferences">
          <button
            type="button"
            className="theme-toggle"
            aria-label={t('Dark mode')}
            aria-pressed={darkMode}
            title={darkMode ? t('Switch to light mode') : t('Switch to dark mode')}
            onClick={onToggleTheme}
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            type="button"
            className="theme-toggle language-toggle"
            aria-label={languageLabel}
            title={languageLabel}
            onClick={toggleLanguage}
          >
            <svg aria-hidden="true" viewBox="0 0 60 40" width="18" height="12">
              {nextLanguage === 'pl' ? (
                <>
                  <path fill="#fff" d="M0 0h60v20H0z" />
                  <path fill="#dc143c" d="M0 20h60v20H0z" />
                </>
              ) : (
                <>
                  <path fill="#012169" d="M0 0h60v40H0z" />
                  <path stroke="#fff" strokeWidth="8" d="m0 0 60 40M60 0 0 40" />
                  <path stroke="#c8102e" strokeWidth="3" d="m0 0 60 40M60 0 0 40" />
                  <path stroke="#fff" strokeWidth="13" d="M30 0v40M0 20h60" />
                  <path stroke="#c8102e" strokeWidth="7" d="M30 0v40M0 20h60" />
                </>
              )}
            </svg>
            {nextLanguage.toUpperCase()}
          </button>
        </div>
      </div>

      <div className="navigation-label">{t('WORKSPACE')}</div>

      <nav className="navigation" aria-label={t('Main navigation')}>
        {navigation.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`nav-item ${activePage === id ? 'active' : ''}`}
            aria-current={activePage === id ? 'page' : undefined}
            onClick={() => onNavigate(id)}
          >
            <Icon size={19} />
            <span>{t(label)}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <Leaf size={20} />

        <div>
          <strong>{t('Charge greener.')}</strong>
          <span>{t('Powered by UK energy data')}</span>
        </div>
      </div>
    </aside>
  );
}
