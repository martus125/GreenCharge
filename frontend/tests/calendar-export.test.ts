import { expect, it } from 'vitest';
import { createCalendarFile } from '../src/utils/calendar-export';
import { booking } from './fixtures';

it('exports both instants in UTC across the repeated London hour', () => {
  const content = createCalendarFile(
    { ...booking, startTime: '2027-10-31T01:30:00+01:00', endTime: '2027-10-31T01:30:00+00:00' },
    'EV charging',
  );
  expect(content).toContain(`UID:${booking.id}@greencharge\r\n`);
  expect(content).toContain('DTSTAMP:20270110T090000Z\r\n');
  expect(content).toContain('DTSTART:20271031T003000Z\r\nDTEND:20271031T013000Z\r\n');
  expect(content).toMatch(/END:VEVENT\r\nEND:VCALENDAR\r\n$/);
});

it('escapes literal text and folds long Unicode lines without splitting characters', () => {
  const content = createCalendarFile(
    { ...booking, chargerLocation: 'Północ, strefa 2; wejście\\A\nPoziom 1' },
    'Ładowanie '.repeat(12),
  );
  expect(content).toContain('LOCATION:Północ\\, strefa 2\\; wejście\\\\A\\nPoziom 1');
  for (const line of content.split('\r\n')) {
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  }
  expect(content.replaceAll('\r\n ', '')).toContain(`SUMMARY:${'Ładowanie '.repeat(12)}\r\n`);
});
