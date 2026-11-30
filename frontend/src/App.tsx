import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';

import Sidebar from './components/Sidebar';
import LoadingState from './components/LoadingState';
import MyBookings from './pages/MyBookings';
import SmartCharging from './pages/SmartCharging';
import { useTheme } from './hooks/useTheme';

import type { Page } from './types/navigation.types';

import type { ReservationDraft } from './types/reservation.types';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Reservations = lazy(() => import('./pages/Reservations'));

function getPage(): Page {
  switch (window.location.hash) {
    case '#/smart-charging':
      return 'smart-charging';
    case '#/reservations':
      return 'reservations';
    case '#/my-bookings':
      return 'my-bookings';
    default:
      return 'dashboard';
  }
}

function subscribeToPage(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function App() {
  const activePage = useSyncExternalStore(subscribeToPage, getPage);
  const { theme, toggleTheme } = useTheme();

  const [reservationDraft, setReservationDraft] = useState<ReservationDraft | null>(null);

  useEffect(
    () =>
      subscribeToPage(() => {
        if (getPage() !== 'reservations') setReservationDraft(null);
      }),
    [],
  );

  function navigate(page: Page) {
    if (page === activePage) return;
    setReservationDraft(null);
    window.location.hash = `/${page}`;
  }

  function handleReserve(draft: ReservationDraft) {
    setReservationDraft(draft);
    window.location.hash = '/reservations';
  }

  return (
    <div className="app-layout">
      <Sidebar
        activePage={activePage}
        onNavigate={navigate}
        darkMode={theme === 'dark'}
        onToggleTheme={toggleTheme}
      />

      <main className="main-content">
        {activePage === 'dashboard' && (
          <Suspense fallback={<LoadingState message="Loading dashboard..." />}>
            <Dashboard onPlanCharging={() => navigate('smart-charging')} />
          </Suspense>
        )}

        {activePage === 'smart-charging' && <SmartCharging onReserve={handleReserve} />}

        {activePage === 'reservations' && (
          <Suspense fallback={<LoadingState message="Loading reservations..." />}>
            <Reservations draft={reservationDraft} onViewBookings={() => navigate('my-bookings')} />
          </Suspense>
        )}

        {activePage === 'my-bookings' && (
          <MyBookings onBrowseReservations={() => navigate('reservations')} />
        )}
      </main>
    </div>
  );
}

export default App;
