import { hourUnit, useLanguage } from '../i18n/language';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { CalendarCheck, Zap } from 'lucide-react';
import { DateTime } from 'luxon';

import type { Charger, ChargerBooking } from '../types/charger.types';
import type { CreateReservationInput } from '../types/reservation.types';
import {
  getReservationEnd,
  getStartOptions,
  londonTime,
  overlapsBooking,
  RESERVATION_DURATIONS,
} from '../utils/reservation.utils';

export interface ReservationFields {
  date: string;
  time: string;
  durationHours: number;
  offset?: number;
}

interface ReservationFormProps {
  charger: Charger;
  fields: ReservationFields;
  bookings: ChargerBooking[] | null;
  submitting: boolean;
  onChange: (fields: ReservationFields) => void;
  onConfirm: (input: CreateReservationInput) => void;
}

export default function ReservationForm({
  charger,
  fields,
  bookings,
  submitting,
  onChange,
  onConfirm,
}: ReservationFormProps) {
  const { t, locale, language } = useLanguage();
  const messageId = useId();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const options = getStartOptions(fields.date, fields.time);
  const start =
    options.length === 1 ? options[0] : options.find((option) => option.offset === fields.offset);
  const durationValid = RESERVATION_DURATIONS.includes(fields.durationHours);
  const end = durationValid && start ? getReservationEnd(start, fields.durationHours) : undefined;

  function validate(at: number) {
    if (!fields.date || !fields.time) return t('Choose a start date and time.');
    if (!/:(00|30)$/.test(fields.time)) return t('Choose a start time on the hour or half hour.');
    if (!options.length)
      return t('This local time does not exist in Europe/London. Choose another time.');
    if (!start) return t('This local time occurs twice. Choose which occurrence to reserve.');
    if (start.toMillis() <= at) return t('Choose a start time in the future.');
    if (!end) return t('Choose a duration between 1 and 6 whole hours.');
    if (bookings && overlapsBooking(bookings, start.toMillis(), end.toMillis())) {
      return t('This time overlaps an existing reservation. Choose another charger or time.');
    }
    return null;
  }

  const error = validate(now);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submittedAt = DateTime.now().toMillis();
    setNow(submittedAt);
    const startTime = start?.toUTC().toISO();
    if (!validate(submittedAt) && bookings && !submitting && startTime) {
      onConfirm({ chargerId: charger.id, startTime, durationHours: fields.durationHours });
    }
  }

  return (
    <form className="card reservation-form" aria-describedby={messageId} onSubmit={submit}>
      <h2>{t('Book a charging session')}</h2>
      <fieldset disabled={submitting}>
        <label>
          {t('Start date')}
          <input
            type="date"
            required
            min={londonTime(new Date(now).toISOString()).toISODate() ?? undefined}
            value={fields.date}
            onChange={(event) =>
              onChange({ ...fields, date: event.target.value, offset: undefined })
            }
          />
        </label>
        <label>
          {t('Start time (London)')}
          <input
            type="time"
            step={1800}
            required
            value={fields.time}
            onChange={(event) =>
              onChange({ ...fields, time: event.target.value, offset: undefined })
            }
          />
        </label>
        {options.length > 1 && (
          <label>
            {t('Clock change occurrence')}
            <select
              required
              value={fields.offset ?? ''}
              onChange={(event) =>
                onChange({
                  ...fields,
                  offset: event.target.value === '' ? undefined : Number(event.target.value),
                })
              }
            >
              <option value="">{t('Choose an occurrence')}</option>
              {options.map((option, index) => (
                <option key={option.offset} value={option.offset}>
                  {index === 0 ? t('First') : t('Second')} ({option.toFormat("'UTC'ZZ")})
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {t('Duration')}
          <select
            value={fields.durationHours}
            onChange={(event) => onChange({ ...fields, durationHours: Number(event.target.value) })}
          >
            {RESERVATION_DURATIONS.map((duration) => (
              <option value={duration} key={duration}>
                {duration} {hourUnit(language, duration)}
              </option>
            ))}
          </select>
        </label>
      </fieldset>

      <div className="reservation-summary">
        <strong>
          <Zap size={16} /> {charger.name}
        </strong>
        <span className="muted">
          {charger.location} · {charger.powerKw} kW
        </span>
        <dl>
          <dt>{t('Starts')}</dt>
          <dd>{start?.toFormat('dd LLL yyyy, HH:mm ZZZZ', { locale }) ?? '—'}</dd>
          <dt>{t('Ends')}</dt>
          <dd>{end?.toFormat('dd LLL yyyy, HH:mm ZZZZ', { locale }) ?? '—'}</dd>
        </dl>
      </div>

      <p id={messageId} className="reservation-validation" role="status">
        {fields.date && fields.time ? error : null}
      </p>
      <button
        type="submit"
        className="button button-primary"
        disabled={submitting || !bookings || !!error}
      >
        <CalendarCheck size={18} />
        {submitting ? t('Confirming…') : t('Confirm reservation')}
      </button>
    </form>
  );
}
