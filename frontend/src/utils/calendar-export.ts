import type { Reservation } from '../types/reservation.types';

const encoder = new TextEncoder();

function escapeText(value: string) {
  return value
    .replaceAll('\\', '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/[,;]/g, '\\$&');
}

function utcTimestamp(value: string) {
  return new Date(value).toISOString().replace(/[-:]|\.\d{3}/g, '');
}

function foldLine(line: string) {
  if (encoder.encode(line).length <= 75) return line;

  let folded = '';
  let bytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > 75) {
      folded += '\r\n ';
      bytes = 1;
    }
    folded += character;
    bytes += size;
  }
  return folded;
}

export function createCalendarFile(booking: Reservation, title: string) {
  return (
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//GreenCharge//Reservation Calendar//EN',
      'BEGIN:VEVENT',
      `UID:${escapeText(booking.id)}@greencharge`,
      `DTSTAMP:${utcTimestamp(booking.createdAt)}`,
      `DTSTART:${utcTimestamp(booking.startTime)}`,
      `DTEND:${utcTimestamp(booking.endTime)}`,
      `SUMMARY:${escapeText(title)}`,
      `LOCATION:${escapeText(booking.chargerLocation)}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ]
      .map(foldLine)
      .join('\r\n') + '\r\n'
  );
}
