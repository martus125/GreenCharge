import { DateTime } from 'luxon';

export const ENERGY_TIME_ZONE = 'Europe/London';

export function formatDate(date: string, locale = 'en-GB'): string {
  return DateTime.fromISO(date, {
    zone: ENERGY_TIME_ZONE,
  })
    .setLocale(locale)
    .toFormat('ccc, dd LLL yyyy');
}

export function formatDateTime(date: string, includeOffset = false, locale = 'en-GB'): string {
  return DateTime.fromISO(date)
    .setZone(ENERGY_TIME_ZONE)
    .setLocale(locale)
    .toFormat(includeOffset ? "dd LLL yyyy, HH:mm 'UTC'ZZ" : 'dd LLL yyyy, HH:mm');
}
