import { describe, expect, it } from 'vitest';

import {
  createReservationSchema,
  chargerParamsSchema,
  reservationParamsSchema,
} from '../../src/validators/reservation.schemas.js';

const validInput = {
  chargerId: 1,
  startTime: '2026-12-01T12:00:00.000Z',
  durationHours: 3,
};

describe('createReservationSchema', () => {
  it('should accept valid reservation data', () => {
    const result = createReservationSchema.safeParse(validInput);

    expect(result.success).toBe(true);
  });

  it.each([1, 2, 3, 4, 5, 6])('should accept a duration of %i hours', (durationHours) => {
    const result = createReservationSchema.safeParse({
      ...validInput,
      durationHours,
    });

    expect(result.success).toBe(true);
  });

  it.each([0, -1, 7, 2.5, '3', null])('should reject an invalid duration: %s', (durationHours) => {
    const result = createReservationSchema.safeParse({
      ...validInput,
      durationHours,
    });

    expect(result.success).toBe(false);
  });

  it.each([0, -1, 1.5, '1', null, 2147483648])(
    'should reject an invalid charger ID: %s',
    (chargerId) => {
      const result = createReservationSchema.safeParse({
        ...validInput,
        chargerId,
      });

      expect(result.success).toBe(false);
    },
  );

  it.each(['invalid-date', '2026-12-01', '2026-12-01T12:00:00', '2026-02-30T12:00:00Z', '', null])(
    'should reject an invalid start time: %s',
    (startTime) => {
      const result = createReservationSchema.safeParse({
        ...validInput,
        startTime,
      });

      expect(result.success).toBe(false);
    },
  );

  it('should accept a timestamp with a timezone offset', () => {
    const result = createReservationSchema.safeParse({
      ...validInput,
      startTime: '2026-12-01T13:00:00+01:00',
    });

    expect(result.success).toBe(true);
  });

  it.each([
    '2026-12-01T12:17:00Z',
    '2026-12-01T12:30:42Z',
    '2026-12-01T12:30:00.000001Z',
    '2026-12-01T12:30:00+05:45',
  ])('rejects a start outside the half-hour grid: %s', (startTime) => {
    expect(createReservationSchema.safeParse({ ...validInput, startTime }).success).toBe(false);
  });

  it('accepts both London clock-change occurrences of an aligned time', () => {
    for (const offset of ['+01:00', '+00:00']) {
      const startTime = `2026-10-25T01:30:00${offset}`;
      expect(createReservationSchema.safeParse({ ...validInput, startTime }).success).toBe(true);
    }
  });

  it.each(['chargerId', 'startTime', 'durationHours'] as const)(
    'should reject a missing required field: %s',
    (field) => {
      const result = createReservationSchema.safeParse({
        ...validInput,
        [field]: undefined,
      });

      expect(result.success).toBe(false);
    },
  );

  it.each([
    ['userId', 'unauthorized-user'],
    ['status', 'cancelled'],
    ['endTime', '2026-12-01T18:00:00Z'],
    ['id', 'custom-id'],
    ['createdAt', '2026-12-01T00:00:00Z'],
  ])('should reject an unauthorized field: %s', (field, value) => {
    const result = createReservationSchema.safeParse({
      ...validInput,
      [field]: value,
    });

    expect(result.success).toBe(false);
  });

  it('should reject an empty object', () => {
    expect(createReservationSchema.safeParse({}).success).toBe(false);
  });

  it('should reject a null request body', () => {
    expect(createReservationSchema.safeParse(null).success).toBe(false);
  });
});

describe('chargerParamsSchema', () => {
  it('should transform a valid charger ID into a number', () => {
    const result = chargerParamsSchema.parse({
      chargerId: '1',
    });

    expect(result.chargerId).toBe(1);
  });

  it.each(['0', '-1', '1.5', 'abc', '', '2147483648', '01'])(
    'should reject an invalid charger parameter: %s',
    (chargerId) => {
      expect(chargerParamsSchema.safeParse({ chargerId }).success).toBe(false);
    },
  );
});

describe('reservationParamsSchema', () => {
  it('should accept a valid reservation UUID', () => {
    const result = reservationParamsSchema.safeParse({
      reservationId: '7d2e815f-183a-4ae0-8e64-c321753e9c21',
    });

    expect(result.success).toBe(true);
  });

  it.each(['invalid-uuid', '123', '', null])(
    'should reject an invalid reservation ID: %s',
    (reservationId) => {
      expect(
        reservationParamsSchema.safeParse({
          reservationId,
        }).success,
      ).toBe(false);
    },
  );
});
