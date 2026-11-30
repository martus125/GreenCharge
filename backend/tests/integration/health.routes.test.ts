import { beforeEach, describe, expect, it, vi } from 'vitest';

import request from 'supertest';

import app from '../../src/app.js';

import { checkDatabaseConnection } from '../../src/config/database.js';

import { ERROR_CODES } from '../../src/types/error.types.js';

vi.mock('../../src/config/database.js', () => ({
  pool: {
    query: vi.fn(),
  },
  checkDatabaseConnection: vi.fn(),
}));

const mockedCheckDatabaseConnection = vi.mocked(checkDatabaseConnection);

describe('Health REST API', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mockedCheckDatabaseConnection.mockResolvedValue(undefined);
  });

  it('answers liveness without probing the database', async () => {
    mockedCheckDatabaseConnection.mockRejectedValue(new Error('Database unavailable'));
    const response = await request(app).get('/api/health/live');

    expect(response.status).toBe(200);
    expect(mockedCheckDatabaseConnection).not.toHaveBeenCalled();
  });

  it('should return a healthy application status', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      status: 'ok',
      service: 'GreenCharge API',
      database: 'connected',
    });

    expect(mockedCheckDatabaseConnection).toHaveBeenCalledTimes(1);
  });

  it('should be accessible without authentication', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
  });

  it('should return 503 when the database is unavailable', async () => {
    mockedCheckDatabaseConnection.mockRejectedValue(new Error('Database connection failed'));

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);

    expect(response.body.error.code).toBe(ERROR_CODES.DATABASE_UNAVAILABLE);
  });

  it('should not expose internal database details', async () => {
    mockedCheckDatabaseConnection.mockRejectedValue(new Error('INTERNAL_DATABASE_TEST_SECRET'));

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);

    expect(response.body.error.message).toBe('The service is temporarily unavailable.');

    expect(response.text).not.toContain('INTERNAL_DATABASE_TEST_SECRET');

    expect(response.body.error).not.toHaveProperty('stack');
  });
});
