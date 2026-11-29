import { describe, expect, it } from 'vitest';
import { DateTime } from 'luxon';

import { calculateReservationPeriod } from '../../src/utils/reservation.utils.js';

import { AppError } from '../../src/utils/app-error.js';
import { ERROR_CODES } from '../../src/types/error.types.js';

const now = DateTime.fromISO('2026-12-01T10:00:00Z');

describe('calculateReservationPeriod', () => {
  it('should calculate the correct reservation end time', () => {
    const result = calculateReservationPeriod('2026-12-01T12:00:00Z', 3, now);

    expect(result.startTime.toISOString()).toBe('2026-12-01T12:00:00.000Z');

    expect(result.endTime.toISOString()).toBe('2026-12-01T15:00:00.000Z');
  });

  it.each([1, 2, 3, 4, 5, 6])('should calculate a reservation lasting %i hours', (hours) => {
    const result = calculateReservationPeriod('2026-12-01T12:00:00Z', hours, now);

    const duration = result.endTime.getTime() - result.startTime.getTime();

    expect(duration).toBe(hours * 60 * 60 * 1000);
  });

  it('should support reservations crossing midnight', () => {
    const result = calculateReservationPeriod('2026-12-01T22:30:00Z', 3, now);

    expect(result.endTime.toISOString()).toBe('2026-12-02T01:30:00.000Z');
  });

  it('should support reservations crossing a year boundary', () => {
    const result = calculateReservationPeriod('2026-12-31T23:00:00Z', 3, now);

    expect(result.endTime.toISOString()).toBe('2027-01-01T02:00:00.000Z');
  });

  it('should normalize timezone offsets to UTC', () => {
    const result = calculateReservationPeriod('2026-12-01T13:00:00+01:00', 3, now);

    expect(result.startTime.toISOString()).toBe('2026-12-01T12:00:00.000Z');

    expect(result.endTime.toISOString()).toBe('2026-12-01T15:00:00.000Z');
  });

  it('should allow a reservation starting at a half-hour boundary', () => {
    const result = calculateReservationPeriod('2026-12-01T12:30:00Z', 2, now);

    expect(result.endTime.toISOString()).toBe('2026-12-01T14:30:00.000Z');
  });

  it('should reject reservations starting in the past', () => {
    expect(() => calculateReservationPeriod('2026-12-01T09:00:00Z', 3, now)).toThrow(
      expect.objectContaining({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
      }),
    );
  });

  it('should reject reservations starting exactly at the current time', () => {
    expect(() => calculateReservationPeriod('2026-12-01T10:00:00Z', 3, now)).toThrow(AppError);
  });

  it('should reject invalid date strings', () => {
    expect(() => calculateReservationPeriod('invalid-date', 3, now)).toThrow(AppError);
  });

  it.each([0, -1, 7, 2.5, NaN, Infinity])('should reject an invalid duration: %s', (hours) => {
    expect(() => calculateReservationPeriod('2026-12-01T12:00:00Z', hours, now)).toThrow(
      expect.objectContaining({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
      }),
    );
  });

  it('should preserve the elapsed duration during the spring DST transition', () => {
    const beforeTransition = DateTime.fromISO('2026-03-28T00:00:00Z');

    const result = calculateReservationPeriod('2026-03-29T00:00:00Z', 3, beforeTransition);

    expect(result.endTime.getTime() - result.startTime.getTime()).toBe(3 * 60 * 60 * 1000);
  });

  it('should preserve the elapsed duration during the autumn DST transition', () => {
    const beforeTransition = DateTime.fromISO('2026-10-24T00:00:00Z');

    const result = calculateReservationPeriod('2026-10-25T00:00:00+01:00', 3, beforeTransition);

    expect(result.endTime.getTime() - result.startTime.getTime()).toBe(3 * 60 * 60 * 1000);
  });
});
