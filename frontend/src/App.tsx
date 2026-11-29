import { lazy, Suspense, useState } from 'react';

import Sidebar from './components/Sidebar';
import LoadingState from './components/LoadingState';
import MyBookings from './pages/MyBookings';
import SmartCharging from './pages/SmartCharging';

import type { Page } from './types/navigation.types';

import type {
  ReservationDraft,
} from './types/reservation.types';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Reservations = lazy(() => import('./pages/Reservations'));

function App() {
  const [activePage, setActivePage] =
    useState<Page>('dashboard');

  const [reservationDraft, setReservationDraft] =
    useState<ReservationDraft | null>(null);

  function navigate(page: Page) {
    if (page === activePage) return;
    setReservationDraft(null);
    setActivePage(page);
  }

  function handleReserve(draft: ReservationDraft) {
    setReservationDraft(draft);
    setActivePage('reservations');
  }

  return (
    <div className="app-layout">
      <Sidebar
        activePage={activePage}
        onNavigate={navigate}
      />

      <main className="main-content">
        {activePage === 'dashboard' && (
          <Suspense fallback={<LoadingState message="Loading dashboard..." />}>
            <Dashboard onPlanCharging={() => navigate('smart-charging')} />
          </Suspense>
        )}

        {activePage === 'smart-charging' && (
          <SmartCharging onReserve={handleReserve} />
        )}

        {activePage === 'reservations' && (
          <Suspense fallback={<LoadingState message="Loading reservations..." />}>
            <Reservations
              draft={reservationDraft}
              onViewBookings={() => navigate('my-bookings')}
            />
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
