import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';

import type { Request } from 'express';

import { deriveUserId, getAuthenticatedUserId } from '../../src/utils/auth.utils.js';

import { AppError } from '../../src/utils/app-error.js';
import { ERROR_CODES } from '../../src/types/error.types.js';

const tokenA = '550e8400-e29b-41d4-a716-446655440000';
const tokenB = '550e8400-e29b-41d4-a716-446655440001';

const secretA = 'a'.repeat(64);
const secretB = 'b'.repeat(64);

describe('deriveUserId', () => {
  it('should generate the same identifier for the same token and secret', () => {
    const first = deriveUserId(tokenA, secretA);
    const second = deriveUserId(tokenA, secretA);

    expect(first).toBe(second);
  });

  it('should generate different identifiers for different tokens', () => {
    expect(deriveUserId(tokenA, secretA)).not.toBe(deriveUserId(tokenB, secretA));
  });

  it('should generate different identifiers for different secrets', () => {
    expect(deriveUserId(tokenA, secretA)).not.toBe(deriveUserId(tokenA, secretB));
  });

  it('should generate an identifier in PostgreSQL UUID format', () => {
    const result = deriveUserId(tokenA, secretA);

    expect(result).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/);
  });

  it('should generate a 36-character identifier', () => {
    expect(deriveUserId(tokenA, secretA)).toHaveLength(36);
  });

  it('should not return the original session token', () => {
    expect(deriveUserId(tokenA, secretA)).not.toBe(tokenA);
  });

  it('should use HMAC-SHA256 to derive the identifier', () => {
    const expectedHash = createHmac('sha256', secretA).update(tokenA).digest('hex').slice(0, 32);

    const result = deriveUserId(tokenA, secretA).replace(/-/g, '');

    expect(result).toBe(expectedHash);
  });
});

describe('getAuthenticatedUserId', () => {
  it('should return the authenticated user identifier', () => {
    const userId = deriveUserId(tokenA, secretA);

    const request = {
      user: { userId },
    } as Request;

    expect(getAuthenticatedUserId(request)).toBe(userId);
  });

  it('should reject a request without an authenticated user', () => {
    const request = {} as Request;

    expect(() => getAuthenticatedUserId(request)).toThrow(AppError);

    expect(() => getAuthenticatedUserId(request)).toThrow(
      expect.objectContaining({
        statusCode: 401,
        code: ERROR_CODES.UNAUTHORIZED,
      }),
    );
  });

  it('should reject an empty user identifier', () => {
    const request = {
      user: { userId: '' },
    } as Request;

    expect(() => getAuthenticatedUserId(request)).toThrow(
      expect.objectContaining({
        statusCode: 401,
        code: ERROR_CODES.UNAUTHORIZED,
      }),
    );
  });
});
