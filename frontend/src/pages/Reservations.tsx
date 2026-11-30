import { useLanguage } from '../i18n/language';
import { useCallback, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Zap } from 'lucide-react';

import ErrorMessage from '../components/ErrorMessage';
import LoadingState from '../components/LoadingState';
import ReservationCalendar from '../components/ReservationCalendar';
import ReservationForm, { type ReservationFields } from '../components/ReservationForm';
import { useReservationQuery } from '../hooks/useReservationQuery';
import { ApiError } from '../services/api';
import { getChargerBookings, getChargers } from '../services/charger.service';
import { createReservation } from '../services/reservation.service';
import type { Charger } from '../types/charger.types';
import type {
  CreateReservationInput,
  Reservation,
  ReservationDraft,
} from '../types/reservation.types';
import { formatDateTime } from '../utils/date.utils';
import { londonTime, reservationError } from '../utils/reservation.utils';

interface ReservationsProps {
  draft: ReservationDraft | null;
  onViewBookings: () => void;
}

function fieldsFromStart(startTime: string, durationHours: number): ReservationFields {
  const start = londonTime(startTime);
  return {
    date: start.toISODate() ?? '',
    time: start.isValid ? start.toFormat('HH:mm') : '',
    offset: start.isValid ? start.offset : undefined,
    durationHours,
  };
}

function ReservationWorkspace({
  chargers,
  draft,
  onViewBookings,
  initialCharger,
}: ReservationsProps & { chargers: Charger[]; initialCharger: Charger }) {
  const { t, locale } = useLanguage();
  const [charger, setCharger] = useState(initialCharger);
  const [fields, setFields] = useState<ReservationFields>(() =>
    draft
      ? fieldsFromStart(draft.startTime, draft.durationHours)
      : { date: '', time: '', durationHours: 1 },
  );
  const [submitting, setSubmitting] = useState(false);
  const pending = useRef(false);
  const [success, setSuccess] = useState<Reservation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadBookings = useCallback(
    (signal: AbortSignal) => getChargerBookings(charger.id, signal),
    [charger.id],
  );
  const { result, refresh } = useReservationQuery(loadBookings);
  const bookings = result.status === 'ready' ? result.data : null;

  function changeFields(next: ReservationFields) {
    setFields(next);
    setError(null);
  }

  async function confirm(input: CreateReservationInput) {
    if (pending.current) return;

    pending.current = true;
    setSubmitting(true);
    setSuccess(null);
    setError(null);

    try {
      const reservation = await createReservation(input);
      setSuccess(reservation);
      setFields({ date: '', time: '', durationHours: input.durationHours });
      refresh();
    } catch (err: unknown) {
      setError(reservationError(err, 'Unable to create the reservation. Please try again.'));
      if (
        err instanceof ApiError &&
        (err.statusCode === 409 || err.code === 'RESERVATION_CONFLICT')
      ) {
        refresh();
      }
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="card charger-picker">
        <h2>{t('Choose a charger')}</h2>
        <div className="charger-options" role="group" aria-label={t('Chargers')}>
          {chargers.map((option) => (
            <button
              type="button"
              className="charger-option"
              key={option.id}
              aria-pressed={charger.id === option.id}
              disabled={submitting}
              onClick={() => {
                if (charger.id === option.id) return;
                setCharger(option);
                setError(null);
              }}
            >
              <Zap size={18} />
              <span>
                <strong>{option.name}</strong>
                <small>
                  {option.location} · {option.powerKw} kW
                </small>
              </span>
            </button>
          ))}
        </div>
      </section>

      {success && (
        <div className="info-strip reservation-success">
          <span role="status">
            <CheckCircle2 size={18} />
            {t('Reservation confirmed for {charger} on {date} (London).', {
              charger: success.chargerName,
              date: formatDateTime(success.startTime, false, locale),
            })}
          </span>
          <button type="button" className="button button-secondary" onClick={onViewBookings}>
            {t('My Bookings')}
            <ArrowRight size={16} />
          </button>
        </div>
      )}

      <div className="reservation-layout">
        <section className="card reservation-calendar">
          <h2>{t('Charger calendar')}</h2>
          {result.status === 'loading' && (
            <LoadingState message="Loading charger reservations..." />
          )}
          {result.status === 'error' && <ErrorMessage message={result.message} onRetry={refresh} />}
          <ReservationCalendar
            bookings={bookings}
            initialDate={draft ? (londonTime(draft.startTime).toISODate() ?? undefined) : undefined}
            durationHours={fields.durationHours}
            onSelect={(startTime, chooseOccurrence) => {
              if (pending.current) return;
              const next = fieldsFromStart(startTime, fields.durationHours);
              changeFields(chooseOccurrence ? { ...next, offset: undefined } : next);
            }}
          />
        </section>
        <div className="reservation-actions">
          <ReservationForm
            charger={charger}
            fields={fields}
            bookings={bookings}
            submitting={submitting}
            onChange={changeFields}
            onConfirm={confirm}
          />
          {error && <ErrorMessage message={error} />}
        </div>
      </div>
    </>
  );
}

export default function Reservations({ draft, onViewBookings }: ReservationsProps) {
  const { t } = useLanguage();
  const { result, refresh } = useReservationQuery(getChargers);
  const firstCharger = result.status === 'ready' ? result.data[0] : undefined;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>{t('Reservations')}</h1>
          <p>{t('Choose a charger and book a time to charge your electric vehicle.')}</p>
        </div>
      </header>
      {result.status === 'loading' && <LoadingState message="Loading chargers..." />}
      {result.status === 'error' && <ErrorMessage message={result.message} onRetry={refresh} />}
      {result.status === 'ready' &&
        (firstCharger ? (
          <ReservationWorkspace
            chargers={result.data}
            initialCharger={firstCharger}
            draft={draft}
            onViewBookings={onViewBookings}
          />
        ) : (
          <p className="card">{t('No chargers are currently available.')}</p>
        ))}
    </div>
  );
}
