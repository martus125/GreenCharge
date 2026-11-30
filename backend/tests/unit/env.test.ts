import { describe, expect, it } from 'vitest';
import { env, validateEnvironment } from '../../src/config/env.js';

const valid = {
  ...env,
  port: 3000,
  nodeEnv: 'test',
  trustProxyHops: 0,
  frontendUrl: 'http://localhost:5173',
  carbonIntensityApiUrl: 'https://api.carbonintensity.org.uk',
  databaseUrl: 'postgresql://localhost/greencharge_test',
  sessionSecret: 'a'.repeat(64),
};

describe('startup configuration', () => {
  it('accepts a complete configuration', () => {
    expect(validateEnvironment(valid)).toEqual([]);
  });

  it('reports only variable names when required values are missing or invalid', () => {
    expect(
      validateEnvironment({ ...valid, databaseUrl: '', sessionSecret: 'invalid-secret' }),
    ).toEqual(['DATABASE_URL', 'SESSION_SECRET']);
  });
});
