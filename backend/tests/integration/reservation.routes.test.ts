import { beforeEach, describe, expect, it, vi } from 'vitest';

import request from 'supertest';

import app from '../../src/app.js';

import { findChargerById } from '../../src/repositories/charger.repository.js';

import {
  insertReservation,
  findReservationsByUserId,
  findReservationByIdAndUserId,
  cancelReservationByIdAndUserId,
} from '../../src/repositories/reservation.repository.js';

import {
  TEST_SESSION_SECRET,
  TEST_TOKEN_A,
  TEST_TOKEN_B,
  TEST_RESERVATION_ID,
  TEST_CHARGER,
  createReservationRow,
} from '../fixtures/reservation.fixtures.js';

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

const baseUrl = '/api/v1/reservations';

const userIdA = deriveUserId(TEST_TOKEN_A, TEST_SESSION_SECRET);

const userIdB = deriveUserId(TEST_TOKEN_B, TEST_SESSION_SECRET);

const authorizationA = `Bearer ${TEST_TOKEN_A}`;
const authorizationB = `Bearer ${TEST_TOKEN_B}`;

const validInput = {
  chargerId: 1,
  startTime: '2099-12-01T12:00:00.000Z',
  durationHours: 3,
};

const mockedFindCharger = vi.mocked(findChargerById);
const mockedInsert = vi.mocked(insertReservation);

const mockedFindByUser = vi.mocked(findReservationsByUserId);

const mockedFindById = vi.mocked(findReservationByIdAndUserId);

const mockedCancel = vi.mocked(cancelReservationByIdAndUserId);

describe('Reservation REST API', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mockedFindCharger.mockResolvedValue(TEST_CHARGER);

    mockedInsert.mockResolvedValue(createReservationRow());

    mockedFindByUser.mockImplementation(async (userId) =>
      userId === userIdA ? [createReservationRow()] : [],
    );

    mockedFindById.mockImplementation(async (reservationId, userId) =>
      reservationId === TEST_RESERVATION_ID && userId === userIdA ? createReservationRow() : null,
    );

    mockedCancel.mockImplementation(
      async (reservationId, userId) => reservationId === TEST_RESERVATION_ID && userId === userIdA,
    );
  });

  describe('POST /api/v1/reservations', () => {
    it('should create a valid reservation', async () => {
      const response = await request(app)
        .post(baseUrl)
        .set('Authorization', authorizationA)
        .send(validInput);

      expect(response.status).toBe(201);

      expect(response.body.data).toMatchObject({
        id: TEST_RESERVATION_ID,
        chargerId: 1,
        durationHours: 3,
        status: 'active',
        startTime: '2099-12-01T12:00:00.000Z',
        endTime: '2099-12-01T15:00:00.000Z',
        cancelledAt: null,
      });
    });

    it('should return the Location header', async () => {
      const response = await request(app)
        .post(baseUrl)
        .set('Authorization', authorizationA)
        .send(validInput);

      expect(response.status).toBe(201);

      expect(response.headers.location).toBe(`${baseUrl}/${TEST_RESERVATION_ID}`);
    });

    it('should derive the reservation owner from the session token', async () => {
      const response = await request(app)
        .post(baseUrl)
        .set('Authorization', authorizationA)
        .send(validInput);

      expect(response.status).toBe(201);

      expect(mockedInsert).toHaveBeenCalledWith({
        chargerId: 1,
        userId: userIdA,
        startTime: new Date('2099-12-01T12:00:00.000Z'),
        endTime: new Date('2099-12-01T15:00:00.000Z'),
      });
    });

    it('should not expose private authentication data', async () => {
      const response = await request(app)
        .post(baseUrl)
        .set('Authorization', authorizationA)
        .send(validInput);

      expect(response.status).toBe(201);

      expect(response.body.data).not.toHaveProperty('userId');

      expect(response.body.data).not.toHaveProperty('user_id');

      expect(response.body.data).not.toHaveProperty('sessionToken');

      expect(response.text).not.toContain(userIdA);
      expect(response.text).not.toContain(TEST_TOKEN_A);
      expect(response.text).not.toContain(TEST_SESSION_SECRET);
    });

    it('should return 409 when a reservation overlaps', async () => {
      mockedInsert.mockRejectedValue({
        code: '23P01',
        detail: 'INTERNAL_CONFLICT_DETAILS',
      });

      const response = await request(app)
        .post(baseUrl)
        .set('Authorization', authorizationA)
        .send(validInput);

      expect(response.status).toBe(409);

      expect(response.body.error.code).toBe(ERROR_CODES.RESERVATION_CONFLICT);

      expect(response.text).not.toContain('INTERNAL_CONFLICT_DETAILS');
    });

    it('should return 404 for a nonexistent charger', async () => {
      mockedFindCharger.mockResolvedValue(null);

      const response = await request(app)
        .post(baseUrl)
        .set('Authorization', authorizationA)
        .send(validInput);

      expect(response.status).toBe(404);

      expect(response.body.error.code).toBe(ERROR_CODES.CHARGER_NOT_FOUND);

      expect(mockedInsert).not.toHaveBeenCalled();
    });

    it('should handle a foreign key violation safely', async () => {
      mockedInsert.mockRejectedValue({
        code: '23503',
      });

      const response = await request(app)
        .post(baseUrl)
        .set('Authorization', authorizationA)
        .send(validInput);

      expect(response.status).toBe(404);

      expect(response.body.error.code).toBe(ERROR_CODES.CHARGER_NOT_FOUND);
    });

    it('should reject reservations starting in the past', async () => {
      const response = await request(app)
        .post(baseUrl)
        .set('Authorization', authorizationA)
        .send({
          ...validInput,
          startTime: '2020-01-01T12:00:00Z',
        });

      expect(response.status).toBe(400);

      expect(response.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

      expect(mockedInsert).not.toHaveBeenCalled();
    });

    it.each([0, -1, 7, 2.5, '3', null])(
      'should reject an invalid duration: %s',
      async (durationHours) => {
        const response = await request(app)
          .post(baseUrl)
          .set('Authorization', authorizationA)
          .send({
            ...validInput,
            durationHours,
          });

        expect(response.status).toBe(400);

        expect(response.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

        expect(mockedInsert).not.toHaveBeenCalled();
      },
    );

    it.each(['userId', 'status', 'endTime', 'id'])(
      'should reject an unauthorized field: %s',
      async (field) => {
        const response = await request(app)
          .post(baseUrl)
          .set('Authorization', authorizationA)
          .send({
            ...validInput,
            [field]: 'unauthorized-value',
          });

        expect(response.status).toBe(400);
        expect(mockedInsert).not.toHaveBeenCalled();
      },
    );

    it('should reject requests without authentication', async () => {
      const response = await request(app).post(baseUrl).send(validInput);

      expect(response.status).toBe(401);
      expect(mockedInsert).not.toHaveBeenCalled();
    });

    it('should reject unsupported content types', async () => {
      const response = await request(app)
        .post(baseUrl)
        .set('Authorization', authorizationA)
        .set('Content-Type', 'text/plain')
        .send('invalid body');

      expect(response.status).toBe(415);

      expect(response.body.error.code).toBe(ERROR_CODES.UNSUPPORTED_MEDIA_TYPE);
    });

    it('should reject malformed JSON', async () => {
      const response = await request(app)
        .post(baseUrl)
        .set('Authorization', authorizationA)
        .set('Content-Type', 'application/json')
        .send('{"chargerId":');

      expect(response.status).toBe(400);

      expect(response.body.error.code).toBe(ERROR_CODES.INVALID_JSON);
    });

    it('should not expose unexpected database errors', async () => {
      mockedInsert.mockRejectedValue(new Error('INTERNAL_DATABASE_SECRET'));

      const response = await request(app)
        .post(baseUrl)
        .set('Authorization', authorizationA)
        .send(validInput);

      expect(response.status).toBe(500);

      expect(response.body.error.code).toBe(ERROR_CODES.INTERNAL_SERVER_ERROR);

      expect(response.text).not.toContain('INTERNAL_DATABASE_SECRET');
    });
  });

  describe('GET /api/v1/reservations', () => {
    it('should return the current user reservations', async () => {
      const response = await request(app).get(baseUrl).set('Authorization', authorizationA);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.meta.count).toBe(1);

      expect(mockedFindByUser).toHaveBeenCalledWith(userIdA);
    });

    it('should not return reservations belonging to another user', async () => {
      const response = await request(app).get(baseUrl).set('Authorization', authorizationB);

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual([]);
      expect(response.body.meta.count).toBe(0);

      expect(mockedFindByUser).toHaveBeenCalledWith(userIdB);
    });

    it('should reject unauthenticated requests', async () => {
      const response = await request(app).get(baseUrl);

      expect(response.status).toBe(401);

      expect(mockedFindByUser).not.toHaveBeenCalled();
    });

    it('should prevent caching of private reservations', async () => {
      const response = await request(app).get(baseUrl).set('Authorization', authorizationA);

      expect(response.status).toBe(200);

      expect(response.headers['cache-control']).toBe('no-store');
    });
  });

  describe('GET /api/v1/reservations/:reservationId', () => {
    it('should return an owned reservation', async () => {
      const response = await request(app)
        .get(`${baseUrl}/${TEST_RESERVATION_ID}`)
        .set('Authorization', authorizationA);

      expect(response.status).toBe(200);

      expect(response.body.data.id).toBe(TEST_RESERVATION_ID);

      expect(mockedFindById).toHaveBeenCalledWith(TEST_RESERVATION_ID, userIdA);
    });

    it('should reject access to another user reservation', async () => {
      const response = await request(app)
        .get(`${baseUrl}/${TEST_RESERVATION_ID}`)
        .set('Authorization', authorizationB);

      expect(response.status).toBe(404);

      expect(response.body.error.code).toBe(ERROR_CODES.RESERVATION_NOT_FOUND);

      expect(mockedFindById).toHaveBeenCalledWith(TEST_RESERVATION_ID, userIdB);
    });

    it('should return 404 for a nonexistent reservation', async () => {
      mockedFindById.mockResolvedValue(null);

      const response = await request(app)
        .get(`${baseUrl}/${TEST_RESERVATION_ID}`)
        .set('Authorization', authorizationA);

      expect(response.status).toBe(404);
    });

    it('should reject invalid reservation identifiers', async () => {
      const response = await request(app)
        .get(`${baseUrl}/invalid-id`)
        .set('Authorization', authorizationA);

      expect(response.status).toBe(400);

      expect(mockedFindById).not.toHaveBeenCalled();
    });

    it('should require authentication', async () => {
      const response = await request(app).get(`${baseUrl}/${TEST_RESERVATION_ID}`);

      expect(response.status).toBe(401);
    });
  });

  describe('DELETE /api/v1/reservations/:reservationId', () => {
    it('should cancel an owned reservation', async () => {
      const response = await request(app)
        .delete(`${baseUrl}/${TEST_RESERVATION_ID}`)
        .set('Authorization', authorizationA);

      expect(response.status).toBe(204);
      expect(response.text).toBe('');

      expect(mockedCancel).toHaveBeenCalledWith(TEST_RESERVATION_ID, userIdA);
    });

    it('should allow repeated cancellation', async () => {
      mockedCancel.mockResolvedValue(false);

      mockedFindById.mockResolvedValue(
        createReservationRow({
          status: 'cancelled',
          cancelled_at: new Date('2099-11-30T12:00:00Z'),
        }),
      );

      const response = await request(app)
        .delete(`${baseUrl}/${TEST_RESERVATION_ID}`)
        .set('Authorization', authorizationA);

      expect(response.status).toBe(204);
      expect(response.text).toBe('');
    });

    it('returns 409 when the owner tries to cancel a completed reservation', async () => {
      mockedCancel.mockResolvedValue(false);
      mockedFindById.mockResolvedValue(
        createReservationRow({
          start_time: new Date('2000-01-01T10:00:00Z'),
          end_time: new Date('2000-01-01T12:00:00Z'),
        }),
      );

      const response = await request(app)
        .delete(`${baseUrl}/${TEST_RESERVATION_ID}`)
        .set('Authorization', authorizationA);

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe(ERROR_CODES.RESERVATION_ALREADY_ENDED);
    });

    it('should reject cancellation of another user reservation', async () => {
      const response = await request(app)
        .delete(`${baseUrl}/${TEST_RESERVATION_ID}`)
        .set('Authorization', authorizationB);

      expect(response.status).toBe(404);

      expect(response.body.error.code).toBe(ERROR_CODES.RESERVATION_NOT_FOUND);

      expect(mockedCancel).toHaveBeenCalledWith(TEST_RESERVATION_ID, userIdB);
    });

    it('should return 404 for a nonexistent reservation', async () => {
      mockedCancel.mockResolvedValue(false);
      mockedFindById.mockResolvedValue(null);

      const response = await request(app)
        .delete(`${baseUrl}/${TEST_RESERVATION_ID}`)
        .set('Authorization', authorizationA);

      expect(response.status).toBe(404);
    });

    it('should reject invalid reservation identifiers', async () => {
      const response = await request(app)
        .delete(`${baseUrl}/invalid-id`)
        .set('Authorization', authorizationA);

      expect(response.status).toBe(400);
      expect(mockedCancel).not.toHaveBeenCalled();
    });

    it('should require authentication', async () => {
      const response = await request(app).delete(`${baseUrl}/${TEST_RESERVATION_ID}`);

      expect(response.status).toBe(401);
      expect(mockedCancel).not.toHaveBeenCalled();
    });
  });
});
