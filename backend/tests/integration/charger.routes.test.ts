import { beforeEach, describe, expect, it, vi } from 'vitest';

import request from 'supertest';

import app from '../../src/app.js';

import { findAllChargers, findChargerById } from '../../src/repositories/charger.repository.js';

import { findActiveBookingsByChargerId } from '../../src/repositories/reservation.repository.js';

import { deriveUserId } from '../../src/utils/auth.utils.js';
import { ERROR_CODES } from '../../src/types/error.types.js';

vi.mock('../../src/config/database.js', () => ({
  pool: {
    query: vi.fn(),
  },
}));

vi.mock('../../src/config/env.js', () => ({
  env: {
    port: 3000,
    nodeEnv: 'test',
    frontendUrl: 'http://localhost:5173',
    carbonIntensityApiUrl: 'https://api.carbonintensity.org.uk',
    databaseUrl: '',
    sessionSecret: 'a'.repeat(64),
  },
}));

vi.mock('../../src/repositories/charger.repository.js', () => ({
  findAllChargers: vi.fn(),
  findChargerById: vi.fn(),
}));

vi.mock('../../src/repositories/reservation.repository.js', () => ({
  insertReservation: vi.fn(),
  findReservationsByUserId: vi.fn(),
  findReservationByIdAndUserId: vi.fn(),
  findActiveBookingsByChargerId: vi.fn(),
  cancelReservationByIdAndUserId: vi.fn(),
}));

const tokenA = '550e8400-e29b-41d4-a716-446655440000';
const tokenB = '550e8400-e29b-41d4-a716-446655440001';

const userIdA = deriveUserId(tokenA, 'a'.repeat(64));

const chargers = [
  {
    id: 1,
    name: 'GreenCharge 01',
    location: 'London - Central',
    power_kw: 22,
  },
  {
    id: 2,
    name: 'GreenCharge 02',
    location: 'London - West',
    power_kw: 50,
  },
  {
    id: 3,
    name: 'GreenCharge 03',
    location: 'London - North',
    power_kw: 150,
  },
];

const mockedFindAllChargers = vi.mocked(findAllChargers);

const mockedFindChargerById = vi.mocked(findChargerById);

const mockedFindActiveBookings = vi.mocked(findActiveBookingsByChargerId);

describe('Charger REST API', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mockedFindAllChargers.mockResolvedValue(chargers);

    mockedFindChargerById.mockImplementation(
      async (chargerId) => chargers.find((charger) => charger.id === chargerId) ?? null,
    );

    mockedFindActiveBookings.mockImplementation(async (chargerId, userId) => [
      {
        charger_id: chargerId,
        start_time: new Date('2026-12-01T12:00:00Z'),
        end_time: new Date('2026-12-01T15:00:00Z'),
        is_own_reservation: userId === userIdA,
      },
    ]);
  });

  describe('GET /api/v1/chargers', () => {
    it('should return all charging stations', async () => {
      const response = await request(app).get('/api/v1/chargers');

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(3);
      expect(response.body.meta.count).toBe(3);
    });

    it('should be accessible without authentication', async () => {
      const response = await request(app).get('/api/v1/chargers');

      expect(response.status).toBe(200);
    });

    it('should map database fields to camelCase', async () => {
      const response = await request(app).get('/api/v1/chargers');

      expect(response.status).toBe(200);

      expect(response.body.data[0]).toEqual({
        id: 1,
        name: 'GreenCharge 01',
        location: 'London - Central',
        powerKw: 22,
      });

      expect(response.body.data[0]).not.toHaveProperty('power_kw');
    });

    it('should return an empty list when no chargers exist', async () => {
      mockedFindAllChargers.mockResolvedValue([]);

      const response = await request(app).get('/api/v1/chargers');

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual([]);
      expect(response.body.meta.count).toBe(0);
    });

    it('should not expose internal database errors', async () => {
      mockedFindAllChargers.mockRejectedValue(new Error('INTERNAL_DATABASE_TEST_ERROR'));

      const response = await request(app).get('/api/v1/chargers');

      expect(response.status).toBe(500);

      expect(response.body.error.code).toBe(ERROR_CODES.INTERNAL_SERVER_ERROR);

      expect(response.text).not.toContain('INTERNAL_DATABASE_TEST_ERROR');
    });
  });

  describe('GET /api/v1/chargers/:chargerId/reservations', () => {
    it('should return active bookings for a charger', async () => {
      const response = await request(app)
        .get('/api/v1/chargers/1/reservations')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.meta.count).toBe(1);

      expect(response.body.data[0]).toEqual({
        chargerId: 1,
        startTime: '2026-12-01T12:00:00.000Z',
        endTime: '2026-12-01T15:00:00.000Z',
        isOwnReservation: true,
      });
    });

    it('should identify bookings belonging to the current user', async () => {
      const response = await request(app)
        .get('/api/v1/chargers/1/reservations')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(response.status).toBe(200);

      expect(response.body.data[0].isOwnReservation).toBe(true);
    });

    it('should identify bookings belonging to another user', async () => {
      const response = await request(app)
        .get('/api/v1/chargers/1/reservations')
        .set('Authorization', `Bearer ${tokenB}`);

      expect(response.status).toBe(200);

      expect(response.body.data[0].isOwnReservation).toBe(false);
    });

    it('should not expose private reservation information', async () => {
      const response = await request(app)
        .get('/api/v1/chargers/1/reservations')
        .set('Authorization', `Bearer ${tokenB}`);

      expect(response.status).toBe(200);

      const booking = response.body.data[0];

      expect(booking).not.toHaveProperty('id');
      expect(booking).not.toHaveProperty('reservationId');
      expect(booking).not.toHaveProperty('userId');
      expect(booking).not.toHaveProperty('user_id');
      expect(booking).not.toHaveProperty('sessionToken');

      expect(response.text).not.toContain(tokenA);
      expect(response.text).not.toContain(tokenB);
      expect(response.text).not.toContain(userIdA);
    });

    it('should prevent caching of personalized booking data', async () => {
      const response = await request(app)
        .get('/api/v1/chargers/1/reservations')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(response.status).toBe(200);

      expect(response.headers['cache-control']).toBe('no-store');
    });

    it('should return an empty list for an available charger', async () => {
      mockedFindActiveBookings.mockResolvedValue([]);

      const response = await request(app)
        .get('/api/v1/chargers/1/reservations')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual([]);
      expect(response.body.meta.count).toBe(0);
    });

    it('should reject requests without authentication', async () => {
      const response = await request(app).get('/api/v1/chargers/1/reservations');

      expect(response.status).toBe(401);

      expect(response.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);

      expect(mockedFindActiveBookings).not.toHaveBeenCalled();
    });

    it('should reject an invalid session token', async () => {
      const response = await request(app)
        .get('/api/v1/chargers/1/reservations')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
    });

    it('should return 404 for a nonexistent charger', async () => {
      const response = await request(app)
        .get('/api/v1/chargers/999/reservations')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(response.status).toBe(404);

      expect(response.body.error.code).toBe(ERROR_CODES.CHARGER_NOT_FOUND);

      expect(mockedFindActiveBookings).not.toHaveBeenCalled();
    });

    it.each(['0', '-1', 'abc', '1.5', '2147483648'])(
      'should reject an invalid charger ID: %s',
      async (chargerId) => {
        const response = await request(app)
          .get(`/api/v1/chargers/${chargerId}/reservations`)
          .set('Authorization', `Bearer ${tokenA}`);

        expect(response.status).toBe(400);

        expect(response.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

        expect(mockedFindChargerById).not.toHaveBeenCalled();
      },
    );
  });
});
