import { describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

import { requireAuth } from '../../src/middleware/auth.middleware.js';
import { deriveUserId } from '../../src/utils/auth.utils.js';
import { env } from '../../src/config/env.js';
import { AppError } from '../../src/utils/app-error.js';

import type { ErrorRequestHandler } from 'express';

vi.mock('../../src/config/env.js', () => ({
  env: {
    sessionSecret: 'a'.repeat(64),
  },
}));

const token = '550e8400-e29b-41d4-a716-446655440000';

const app = express();

app.get('/protected', requireAuth, (req, res) => {
  res.status(200).json({
    userId: req.user?.userId,
  });
});

const testErrorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
      },
    });

    return;
  }

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
    },
  });
};

app.use(testErrorHandler);

describe('requireAuth', () => {
  it('should reject a request without an authorization header', async () => {
    const response = await request(app).get('/protected');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');

    expect(response.headers['www-authenticate']).toBe('Bearer');
  });

  it.each([
    'Bearer invalid-token',
    'Bearer',
    'Basic invalid-token',
    'invalid-token',
    'Bearer 123',
    'Bearer token another-token',
  ])('should reject an invalid authorization header: %s', async (authorization) => {
    const response = await request(app).get('/protected').set('Authorization', authorization);

    expect(response.status).toBe(401);

    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('should accept a valid anonymous session token', async () => {
    const response = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);

    expect(response.body.userId).toBe(deriveUserId(token, env.sessionSecret));
  });

  it('should accept a case-insensitive Bearer scheme', async () => {
    const response = await request(app).get('/protected').set('Authorization', `bearer ${token}`);

    expect(response.status).toBe(200);
  });

  it('should normalize uppercase UUID tokens', async () => {
    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${token.toUpperCase()}`);

    expect(response.status).toBe(200);

    expect(response.body.userId).toBe(deriveUserId(token, env.sessionSecret));
  });

  it('should reject UUID tokens that are not version 4', async () => {
    const response = await request(app)
      .get('/protected')
      .set('Authorization', 'Bearer 550e8400-e29b-11d4-a716-446655440000');

    expect(response.status).toBe(401);
  });

  it('should not expose the original session token', async () => {
    const response = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.text).not.toContain(token);
  });

  it('should return a safe error when the server secret is invalid', async () => {
    const originalSecret = env.sessionSecret;

    try {
      env.sessionSecret = 'invalid-secret';

      const response = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(500);

      expect(response.body.error.code).toBe('INTERNAL_SERVER_ERROR');

      expect(response.text).not.toContain('invalid-secret');
    } finally {
      env.sessionSecret = originalSecret;
    }
  });
});
