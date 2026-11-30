import { useEffect, useEffectEvent, useRef } from 'react';
import { Calendar } from '@fullcalendar/core';
import enGbLocale from '@fullcalendar/core/locales/en-gb';
import plLocale from '@fullcalendar/core/locales/pl';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import luxonPlugin from '@fullcalendar/luxon3';
import timeGridPlugin from '@fullcalendar/timegrid';
import { Clock } from 'lucide-react';
import { useLanguage } from '../i18n/language';

import type { ChargerBooking } from '../types/charger.types';
import { ENERGY_TIME_ZONE } from '../utils/date.utils';
import {
  getReservationEnd,
  getStartOptions,
  londonTime,
  overlapsBooking,
} from '../utils/reservation.utils';

const timeFormat = { hour: '2-digit', minute: '2-digit', hour12: false } as const;

interface ReservationCalendarProps {
  bookings: ChargerBooking[] | null;
  initialDate?: string;
  durationHours: number;
  onSelect: (startTime: string, chooseOccurrence: boolean) => void;
}

export default function ReservationCalendar({
  bookings,
  initialDate,
  durationHours,
  onSelect,
}: ReservationCalendarProps) {
  const { t, language, locale } = useLanguage();
  const element = useRef<HTMLDivElement>(null);
  const calendar = useRef<Calendar | null>(null);

  const selectTime = useEffectEvent((dateStr: string, allDay: boolean) => {
    if (!bookings) return;

    const now = Date.now();
    if (allDay) {
      const dayStart = londonTime(dateStr);
      const dayEnd = dayStart.plus({ days: 1 });
      for (let start = dayStart; start < dayEnd; start = start.plus({ minutes: 30 })) {
        if (start.toMillis() <= now) continue;
        const end = getReservationEnd(start, durationHours);
        const iso = start.toISO();
        if (iso && !overlapsBooking(bookings, start.toMillis(), end.toMillis())) {
          onSelect(iso, false);
          return;
        }
      }
      return;
    }

    const options = getStartOptions(dateStr.slice(0, 10), dateStr.slice(11, 16));
    const start = options.find((option) => {
      const millis = option.toMillis();
      return millis > now && !overlapsBooking(bookings, millis, millis + 1);
    });
    const iso = start?.toISO();
    if (iso) onSelect(iso, options.length > 1);
  });

  useEffect(() => {
    if (!element.current) return;
    const host = element.current;
    const narrow = window.matchMedia?.('(max-width: 600px)');
    const instance = new Calendar(host, {
      plugins: [timeGridPlugin, dayGridPlugin, interactionPlugin, luxonPlugin],
      initialView: narrow?.matches ? 'timeGridDay' : 'timeGridWeek',
      initialDate,
      timeZone: ENERGY_TIME_ZONE,
      locale: enGbLocale,
      firstDay: 1,
      headerToolbar: {
        start: 'prev,next today',
        center: 'title',
        end: 'timeGridWeek,timeGridDay,dayGridMonth',
      },
      buttonText: { today: 'Today', week: 'Week', day: 'Day', month: 'Month' },
      views: { timeGrid: { dayHeaderFormat: { weekday: 'short', day: 'numeric' } } },
      slotLabelFormat: timeFormat,
      eventTimeFormat: timeFormat,
      displayEventEnd: true,
      allDaySlot: false,
      nowIndicator: true,
      editable: false,
      dayMaxEvents: narrow?.matches ? 0 : true,
      moreLinkClick: 'timeGridDay',
      height: 610,
      dateClick: ({ dateStr, allDay }) => selectTime(dateStr, allDay),
      eventContent: ({ event }) => (event.extendedProps.clockChanges ? event.title : true),
      eventDidMount: ({ el, event }) => {
        el.title = event.extendedProps.description;
      },
    });
    instance.render();
    calendar.current = instance;

    const updateMonthLimit = () => instance.setOption('dayMaxEvents', narrow?.matches ? 0 : true);
    narrow?.addEventListener('change', updateMonthLimit);
    const resizeObserver = new ResizeObserver(() => instance.updateSize());
    resizeObserver.observe(host);

    return () => {
      resizeObserver.disconnect();
      narrow?.removeEventListener('change', updateMonthLimit);
      instance.destroy();
      calendar.current = null;
    };
  }, [initialDate]);

  useEffect(() => {
    const instance = calendar.current;
    instance?.batchRendering(() => {
      instance.setOption('locale', language === 'pl' ? plLocale : enGbLocale);
      instance.setOption('buttonText', {
        today: t('Today'),
        week: t('Week'),
        day: t('Day'),
        month: t('Month'),
      });
      instance.setOption('moreLinkText', (count: number) =>
        window.matchMedia?.('(max-width: 600px)').matches
          ? String(count)
          : t('+{count} more', { count }),
      );
    });
  }, [initialDate, language, t]);

  useEffect(() => {
    const source = calendar.current?.addEventSource(
      (bookings ?? []).map((booking) => {
        const title = t(booking.isOwnReservation ? 'Your reservation' : 'Booked');
        const start = londonTime(booking.startTime);
        const end = londonTime(booking.endTime);
        const clockChanges = start.offset !== end.offset;
        const description = `${title} · ${start.toFormat('dd LLL, HH:mm ZZZZ', { locale })} – ${end.toFormat('dd LLL, HH:mm ZZZZ', { locale })}`;

        // The time grid has one row per wall time, including the repeated hour.
        const sameWallTime =
          start.toFormat('yyyy-MM-dd HH:mm') === end.toFormat('yyyy-MM-dd HH:mm');
        return {
          title: clockChanges ? description : title,
          display: clockChanges ? 'block' : 'auto',
          start: sameWallTime ? start.startOf('hour').toJSDate() : booking.startTime,
          end: sameWallTime ? end.startOf('hour').plus({ hours: 1 }).toJSDate() : booking.endTime,
          classNames: [booking.isOwnReservation ? 'booking-own' : 'booking-other'],
          extendedProps: { description, clockChanges },
        };
      }),
    );
    return () => source?.remove();
  }, [bookings, initialDate, locale, t]);

  return (
    <>
      <div className="reservation-calendar-meta">
        <span>
          <Clock size={16} /> Europe/London
        </span>
        <span>
          <i className="legend-dot booking-own" /> {t('Your reservation')}
        </span>
        <span>
          <i className="legend-dot booking-other" /> {t('Booked')}
        </span>
      </div>
      <div ref={element} />
    </>
  );
}
