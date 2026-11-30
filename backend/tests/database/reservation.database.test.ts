import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { randomUUID } from 'node:crypto';
import { testPool } from '../fixtures/database.fixtures.js';

vi.mock('../../src/config/database.js', async () => {
  const { testPool } = await import('../fixtures/database.fixtures.js');

  return {
    pool: testPool,
  };
});

import {
  insertReservation,
  findReservationsByUserId,
  findReservationByIdAndUserId,
  cancelReservationByIdAndUserId,
  findActiveBookingsByChargerId,
} from '../../src/repositories/reservation.repository.js';

let charger1: number;
let charger2: number;

let userA: string;
let userB: string;

const start = new Date('2099-12-01T12:00:00Z');

function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

function book(chargerId: number, userId: string, offset = 0, duration = 3) {
  return insertReservation({
    chargerId,
    userId,
    startTime: addHours(start, offset),
    endTime: addHours(start, offset + duration),
  });
}

describe('Reservation PostgreSQL integration', () => {
  beforeAll(async () => {
    const result = await testPool.query<{
      id: number;
    }>(
      `
        SELECT id
        FROM chargers
        ORDER BY id
        LIMIT 2
      `,
    );

    if (result.rows.length < 2) {
      throw new Error('At least two test chargers are required.');
    }

    charger1 = result.rows[0].id;
    charger2 = result.rows[1].id;
  });

  beforeEach(() => {
    userA = randomUUID();
    userB = randomUUID();
  });

  it('does not cancel a completed reservation owned by the caller', async () => {
    const reservation = await insertReservation({
      chargerId: charger1,
      userId: userA,
      startTime: new Date('2000-01-01T10:00:00Z'),
      endTime: new Date('2000-01-01T11:00:00Z'),
    });

    expect(await cancelReservationByIdAndUserId(reservation.id, userA)).toBe(false);
    expect((await findReservationByIdAndUserId(reservation.id, userA))?.status).toBe('active');
  });

  afterEach(async () => {
    await testPool.query(
      `
        DELETE FROM reservations
        WHERE user_id = $1
           OR user_id = $2
      `,
      [userA, userB],
    );
  });

  afterAll(async () => {
    await testPool.end();
  });

  it('should persist a valid reservation', async () => {
    const reservation = await book(charger1, userA);

    expect(reservation.id).toBeDefined();
    expect(reservation.status).toBe('active');

    const saved = await findReservationByIdAndUserId(reservation.id, userA);

    expect(saved?.id).toBe(reservation.id);
    expect(saved?.charger_id).toBe(charger1);
  });

  it('should reject an identical booking', async () => {
    await book(charger1, userA);

    await expect(book(charger1, userB)).rejects.toMatchObject({
      code: '23P01',
    });
  });

  it('should reject a partially overlapping booking', async () => {
    await book(charger1, userA);

    await expect(book(charger1, userB, 2, 3)).rejects.toMatchObject({
      code: '23P01',
    });
  });

  it('should reject a booking contained within another booking', async () => {
    await book(charger1, userA, 0, 6);

    await expect(book(charger1, userB, 1, 2)).rejects.toMatchObject({
      code: '23P01',
    });
  });

  it('should allow adjacent bookings', async () => {
    await book(charger1, userA, 0, 3);

    const second = await book(charger1, userB, 3, 3);

    expect(second.status).toBe('active');
  });

  it('should allow simultaneous bookings on different chargers', async () => {
    const results = await Promise.all([book(charger1, userA), book(charger2, userB)]);

    expect(results).toHaveLength(2);
    expect(results[0].charger_id).toBe(charger1);
    expect(results[1].charger_id).toBe(charger2);
  });

  it('should allow only one concurrent overlapping booking', async () => {
    const results = await Promise.allSettled([book(charger1, userA), book(charger1, userB)]);

    const successful = results.filter((result) => result.status === 'fulfilled');

    const rejected = results.filter((result) => result.status === 'rejected');

    expect(successful).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    expect(rejected[0].reason).toMatchObject({
      code: '23P01',
    });

    const reservationsA = await findReservationsByUserId(userA);

    const reservationsB = await findReservationsByUserId(userB);

    expect([...reservationsA, ...reservationsB]).toHaveLength(1);
  });

  it('should allow booking a cancelled time slot', async () => {
    const first = await book(charger1, userA);

    const cancelled = await cancelReservationByIdAndUserId(first.id, userA);

    expect(cancelled).toBe(true);

    const second = await book(charger1, userB);

    expect(second.status).toBe('active');
    expect(second.id).not.toBe(first.id);
  });

  it('should return only reservations owned by the user', async () => {
    const first = await book(charger1, userA);

    await book(charger2, userB);

    const reservations = await findReservationsByUserId(userA);

    expect(reservations).toHaveLength(1);
    expect(reservations[0].id).toBe(first.id);
  });

  it('should prevent access to another user reservation', async () => {
    const reservation = await book(charger1, userA);

    const result = await findReservationByIdAndUserId(reservation.id, userB);

    expect(result).toBeNull();
  });

  it('should prevent cancellation by another user', async () => {
    const reservation = await book(charger1, userA);

    const cancelled = await cancelReservationByIdAndUserId(reservation.id, userB);

    expect(cancelled).toBe(false);

    const saved = await findReservationByIdAndUserId(reservation.id, userA);

    expect(saved?.status).toBe('active');
  });

  it('should exclude cancelled reservations from availability', async () => {
    const reservation = await book(charger1, userA);

    const before = await findActiveBookingsByChargerId(charger1, userA);

    expect(before).toHaveLength(1);
    expect(before[0].is_own_reservation).toBe(true);

    await cancelReservationByIdAndUserId(reservation.id, userA);

    const after = await findActiveBookingsByChargerId(charger1, userA);

    expect(after).toHaveLength(0);
  });
});
