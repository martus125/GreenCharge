import { hourUnit, useLanguage } from '../i18n/language';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock,
  MapPin,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { DateTime } from 'luxon';

import CancelBookingDialog from '../components/CancelBookingDialog';
import ErrorMessage from '../components/ErrorMessage';
import LoadingState from '../components/LoadingState';
import { useReservationQuery } from '../hooks/useReservationQuery';
import { ApiError } from '../services/api';
import { cancelReservation, getReservations } from '../services/reservation.service';
import type { Reservation } from '../types/reservation.types';
import {
  BOOKING_STATUSES,
  bookingError,
  canCancelBooking,
  getBookingStatus,
  type BookingStatus,
} from '../utils/booking.utils';
import { formatDateTime } from '../utils/date.utils';
import { createCalendarFile } from '../utils/calendar-export';

type BookingFilter = 'all' | BookingStatus;
const statuses = Object.keys(BOOKING_STATUSES) as BookingStatus[];
const filters: BookingFilter[] = ['all', ...statuses];

interface MyBookingsProps {
  onBrowseReservations: () => void;
}

export default function MyBookings({ onBrowseReservations }: MyBookingsProps) {
  const { t, locale, language } = useLanguage();
  const { result, refresh } = useReservationQuery(getReservations, bookingError);
  const [filter, setFilter] = useState<BookingFilter>('all');
  const [now, setNow] = useState(() => Date.now());
  const [selected, setSelected] = useState<Reservation | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const pending = useRef(false);
  const successRef = useRef<HTMLParagraphElement>(null);
  const refreshRef = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const update = () => setNow((previous) => Math.max(previous, Date.now()));
    const timer = window.setInterval(update, 1000);
    window.addEventListener('focus', update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', update);
    };
  }, []);

  useEffect(() => {
    if (selected || !trigger.current) return;
    if (success) successRef.current?.focus();
    else if (trigger.current.isConnected) trigger.current.focus();
    else refreshRef.current?.focus();
    trigger.current = null;
  }, [selected, success]);

  const bookings = result.status === 'ready' ? result.data : [];
  const counts = { upcoming: 0, 'in-progress': 0, completed: 0, cancelled: 0 };
  const visibleBookings = bookings.flatMap((booking) => {
    const status = getBookingStatus(booking, now);
    counts[status] += 1;
    return filter === 'all' || filter === status ? [{ booking, status }] : [];
  });

  async function confirmCancellation() {
    if (!selected || pending.current) return;
    const confirmedAt = DateTime.now().toMillis();
    const currentTime = Math.max(now, confirmedAt);
    setNow(currentTime);
    if (!canCancelBooking(getBookingStatus(selected, currentTime))) return;

    pending.current = true;
    setCancelling(true);
    setCancelError(null);
    try {
      await cancelReservation(selected.id);
      setSelected(null);
      setSuccess(selected.chargerName);
      refresh();
    } catch (error: unknown) {
      if (error instanceof ApiError && error.code === 'RESERVATION_ALREADY_ENDED') {
        setNow(Math.max(DateTime.now().toMillis(), Date.parse(selected.endTime)));
        refresh();
      }
      setCancelError(bookingError(error, 'Unable to cancel the reservation. Please try again.'));
    } finally {
      pending.current = false;
      setCancelling(false);
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>{t('My Bookings')}</h1>
          <p>{t('View your charging sessions and manage your reservations.')}</p>
        </div>
        <button
          ref={refreshRef}
          type="button"
          className="button button-secondary"
          aria-disabled={result.status === 'loading' || cancelling}
          onClick={() => {
            if (result.status !== 'loading' && !pending.current) {
              setSuccess(null);
              refresh();
            }
          }}
        >
          <RefreshCw size={16} />
          {t('Refresh bookings')}
        </button>
      </header>

      {success && (
        <p ref={successRef} className="info-strip booking-success" tabIndex={-1} role="status">
          <CheckCircle2 size={18} />{' '}
          {t('Reservation at {charger} cancelled.', { charger: success })}
        </p>
      )}
      {result.status === 'loading' && <LoadingState message="Loading your reservations..." />}
      {result.status === 'error' && <ErrorMessage message={result.message} onRetry={refresh} />}

      {result.status === 'ready' && (
        <>
          <dl className="booking-summary" aria-label={t('Reservation counts')}>
            {statuses.map((status) => (
              <div className="card booking-count" key={status}>
                <dt>{t(BOOKING_STATUSES[status])}</dt>
                <dd>{counts[status]}</dd>
              </div>
            ))}
          </dl>

          <div className="booking-toolbar">
            <div className="booking-filters" role="group" aria-label={t('Filter reservations')}>
              {filters.map((option) => (
                <button
                  type="button"
                  className="button button-secondary booking-filter"
                  key={option}
                  aria-pressed={filter === option}
                  onClick={() => setFilter(option)}
                >
                  {option === 'all' ? t('All') : t(BOOKING_STATUSES[option])}
                </button>
              ))}
            </div>
            <p className="muted booking-time-zone">
              <Clock size={16} /> Europe/London
            </p>
          </div>

          {visibleBookings.length === 0 ? (
            <section className="state-panel booking-empty">
              <CalendarDays size={30} />
              <h2>
                {bookings.length
                  ? t('No reservations match this filter')
                  : t('No reservations yet')}
              </h2>
              <p>
                {bookings.length
                  ? t('Choose a different filter or book another session.')
                  : t('Choose a charger and schedule your first session.')}
              </p>
              <button
                type="button"
                className="button button-primary"
                onClick={onBrowseReservations}
              >
                {t('Browse reservations')}
                <ArrowRight size={16} />
              </button>
            </section>
          ) : (
            <ul className="booking-list" aria-label={t('Your reservations')}>
              {visibleBookings.map(({ booking, status }) => (
                <li className="card booking-item" key={booking.id}>
                  <div className="booking-item-details">
                    <h2>
                      <Zap size={18} /> {booking.chargerName}
                    </h2>
                    <p className="muted">
                      <MapPin size={16} /> {booking.chargerLocation}
                    </p>
                  </div>
                  <dl className="booking-times">
                    <div>
                      <dt>{t('Starts')}</dt>
                      <dd>
                        <time dateTime={booking.startTime}>
                          {formatDateTime(booking.startTime, true, locale)}
                        </time>
                      </dd>
                    </div>
                    <div>
                      <dt>{t('Ends')}</dt>
                      <dd>
                        <time dateTime={booking.endTime}>
                          {formatDateTime(booking.endTime, true, locale)}
                        </time>
                      </dd>
                    </div>
                    <div>
                      <dt>{t('Duration')}</dt>
                      <dd>
                        {booking.durationHours} {hourUnit(language, booking.durationHours)}
                      </dd>
                    </div>
                  </dl>
                  <div className="booking-item-actions">
                    <span className="booking-status" data-status={status}>
                      {t(BOOKING_STATUSES[status])}
                    </span>
                    {status === 'upcoming' && (
                      <a
                        className="button button-secondary"
                        download="greencharge-reservation.ics"
                        href={`data:text/calendar;charset=utf-8,${encodeURIComponent(
                          createCalendarFile(
                            booking,
                            t('EV charging at {charger}', { charger: booking.chargerName }),
                          ),
                        )}`}
                      >
                        <CalendarPlus size={16} />
                        {t('Add to calendar')}
                      </a>
                    )}
                    {canCancelBooking(status) && (
                      <button
                        type="button"
                        className="button button-secondary"
                        aria-haspopup="dialog"
                        onClick={(event) => {
                          trigger.current = event.currentTarget;
                          setSuccess(null);
                          setCancelError(null);
                          setSelected(booking);
                        }}
                      >
                        {t('Cancel reservation')}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {selected && (
        <CancelBookingDialog
          booking={selected}
          pending={cancelling}
          canConfirm={canCancelBooking(getBookingStatus(selected, now))}
          error={cancelError}
          onDismiss={() => {
            if (!pending.current) setSelected(null);
          }}
          onConfirm={confirmCancellation}
        />
      )}
    </div>
  );
}
