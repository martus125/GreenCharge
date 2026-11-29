import { beforeEach, describe, expect, it, vi } from 'vitest';

import request from 'supertest';
import { DateTime } from 'luxon';

import app from '../../src/app.js';

import { getEnergyIntervals } from '../../src/services/carbon-intensity.service.js';

import { createEnergyIntervals, createFullDay } from '../fixtures/energy.fixtures.js';

import { AppError } from '../../src/utils/app-error.js';
import { ERROR_CODES } from '../../src/types/error.types.js';

import { ENERGY_TIME_ZONE } from '../../src/utils/date.utils.js';

vi.mock('../../src/services/carbon-intensity.service.js', () => ({
  getEnergyIntervals: vi.fn(),
}));

vi.mock('../../src/config/database.js', () => ({
  pool: {
    query: vi.fn(),
  },
}));

const mockedGetEnergyIntervals = vi.mocked(getEnergyIntervals);

describe('Energy REST API', () => {
  beforeEach(() => {
    mockedGetEnergyIntervals.mockReset();

    const today = DateTime.now().setZone(ENERGY_TIME_ZONE).startOf('day');

    mockedGetEnergyIntervals.mockResolvedValue([
      ...createFullDay(today, 60),
      ...createFullDay(today.plus({ days: 1 }), 80),
      ...createFullDay(today.plus({ days: 2 }), 70),
    ]);
  });

  describe('GET /api/v1/energy/mix', () => {
    it('should return the energy mix for three days', async () => {
      const response = await request(app).get('/api/v1/energy/mix');

      expect(response.status).toBe(200);
      expect(response.body.data.days).toHaveLength(3);

      expect(response.body.data.timeZone).toBe('Europe/London');

      expect(
        response.body.data.days.map(
          (day: { cleanEnergyPercentage: number }) => day.cleanEnergyPercentage,
        ),
      ).toEqual([60, 80, 70]);
    });

    it('should identify the greenest complete day', async () => {
      const response = await request(app).get('/api/v1/energy/mix');

      expect(response.status).toBe(200);

      expect(response.body.data.greenestDay).toBe(response.body.data.days[1].date);
    });

    it('should return complete forecast coverage', async () => {
      const response = await request(app).get('/api/v1/energy/mix');

      expect(response.status).toBe(200);

      for (const day of response.body.data.days) {
        expect(day.coveragePercentage).toBe(100);
        expect(day.isComplete).toBe(true);
      }
    });

    it('should be accessible without authentication', async () => {
      const response = await request(app).get('/api/v1/energy/mix');

      expect(response.status).toBe(200);
    });

    it('should include security headers', async () => {
      const response = await request(app).get('/api/v1/energy/mix');

      expect(response.headers).toHaveProperty('content-security-policy');

      expect(response.headers['x-content-type-options']).toBe('nosniff');

      expect(response.headers).not.toHaveProperty('x-powered-by');
    });
  });

  describe('GET /api/v1/energy/best-window', () => {
    it.each([1, 2, 3, 4, 5, 6])(
      'should return the best charging window for %i hours',
      async (hours) => {
        const response = await request(app).get('/api/v1/energy/best-window').query({ hours });

        expect(response.status).toBe(200);

        const window = response.body.data.window;

        expect(window.durationHours).toBe(hours);
        expect(window.intervalCount).toBe(hours * 2);
        expect(window.cleanEnergyPercentage).toBe(80);
      },
    );

    it.each(['0', '7', '-1', '2.5', 'abc', ''])(
      'should reject an invalid duration: %s',
      async (hours) => {
        const response = await request(app).get('/api/v1/energy/best-window').query({ hours });

        expect(response.status).toBe(400);

        expect(response.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

        expect(mockedGetEnergyIntervals).not.toHaveBeenCalled();
      },
    );

    it('should reject a missing hours parameter', async () => {
      const response = await request(app).get('/api/v1/energy/best-window');

      expect(response.status).toBe(400);

      expect(response.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    });

    it('should reject duplicate hours parameters', async () => {
      const response = await request(app).get('/api/v1/energy/best-window?hours=2&hours=3');

      expect(response.status).toBe(400);
    });

    it('should reject unknown query parameters', async () => {
      const response = await request(app).get('/api/v1/energy/best-window').query({
        hours: 3,
        unknown: 'value',
      });

      expect(response.status).toBe(400);
    });

    it('should return 503 when continuous data is insufficient', async () => {
      const tomorrow = DateTime.now().setZone(ENERGY_TIME_ZONE).startOf('day').plus({ days: 1 });

      mockedGetEnergyIntervals.mockResolvedValue([...createEnergyIntervals(tomorrow, [80, 90])]);

      const response = await request(app).get('/api/v1/energy/best-window').query({ hours: 3 });

      expect(response.status).toBe(503);

      expect(response.body.error.code).toBe(ERROR_CODES.ENERGY_DATA_UNAVAILABLE);
    });
  });

  describe('Energy provider error handling', () => {
    it('should return 502 when the energy provider fails', async () => {
      mockedGetEnergyIntervals.mockRejectedValue(
        new AppError(502, ERROR_CODES.ENERGY_PROVIDER_ERROR, 'Unable to retrieve energy data.'),
      );

      const response = await request(app).get('/api/v1/energy/mix');

      expect(response.status).toBe(502);

      expect(response.body.error.code).toBe(ERROR_CODES.ENERGY_PROVIDER_ERROR);
    });

    it('should return 504 when the energy provider times out', async () => {
      mockedGetEnergyIntervals.mockRejectedValue(
        new AppError(
          504,
          ERROR_CODES.ENERGY_PROVIDER_TIMEOUT,
          'The energy provider did not respond in time.',
        ),
      );

      const response = await request(app).get('/api/v1/energy/mix');

      expect(response.status).toBe(504);

      expect(response.body.error.code).toBe(ERROR_CODES.ENERGY_PROVIDER_TIMEOUT);
    });

    it('should not expose internal error details', async () => {
      mockedGetEnergyIntervals.mockRejectedValue(new Error('INTERNAL_TEST_SECRET'));

      const response = await request(app).get('/api/v1/energy/mix');

      expect(response.status).toBe(500);

      expect(response.body.error.code).toBe(ERROR_CODES.INTERNAL_SERVER_ERROR);

      expect(response.text).not.toContain('INTERNAL_TEST_SECRET');

      expect(response.body.error).not.toHaveProperty('stack');
    });
  });

  it('should return 404 for an unknown energy endpoint', async () => {
    const response = await request(app).get('/api/v1/energy/unknown');

    expect(response.status).toBe(404);
  });
});
