import { describe, expect, it, vi } from 'vitest';

import request from 'supertest';

import app from '../../src/app.js';

import { ERROR_CODES } from '../../src/types/error.types.js';

vi.mock('../../src/config/database.js', () => ({
  pool: {
    query: vi.fn(),
  },
  checkDatabaseConnection: vi.fn(),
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

const token = '550e8400-e29b-41d4-a716-446655440000';

describe('REST API security', () => {
  it('should reject requests exceeding the JSON body size limit', async () => {
    const response = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${token}`)
      .send({
        payload: 'a'.repeat(20 * 1024),
      });

    expect(response.status).toBe(413);

    expect(response.body.error.code).toBe(ERROR_CODES.PAYLOAD_TOO_LARGE);
  });

  it('should reject malformed JSON safely', async () => {
    const response = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send('{"invalid":');

    expect(response.status).toBe(400);

    expect(response.body.error.code).toBe(ERROR_CODES.INVALID_JSON);
  });

  it('should return a standardized error for unknown endpoints', async () => {
    const response = await request(app).get('/api/v1/nonexistent');

    expect(response.status).toBe(404);

    expect(response.body.error.code).toBe(ERROR_CODES.NOT_FOUND);

    expect(response.body.error.message).toEqual(expect.any(String));
  });

  it('should include security headers', async () => {
    const response = await request(app).get('/api/v1/nonexistent');

    expect(response.headers).toHaveProperty('content-security-policy');

    expect(response.headers['x-content-type-options']).toBe('nosniff');

    expect(response.headers).toHaveProperty('x-frame-options');
  });

  it('should not expose server technology', async () => {
    const response = await request(app).get('/api/v1/nonexistent');

    expect(response.headers).not.toHaveProperty('x-powered-by');
  });

  it('should reject requests exceeding the rate limit', async () => {
    let rateLimitReached = false;

    for (let i = 0; i < 201; i++) {
      const response = await request(app).get('/api/v1/nonexistent');

      if (response.status === 429) {
        expect(response.body.error.code).toBe(ERROR_CODES.RATE_LIMIT_EXCEEDED);

        rateLimitReached = true;
        break;
      }

      expect(response.status).toBe(404);
    }

    expect(rateLimitReached).toBe(true);
  }, 15000);
});
