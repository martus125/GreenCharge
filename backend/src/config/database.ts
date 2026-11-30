import { Pool } from 'pg';
import { env } from './env.js';
import { logUnexpectedError } from '../utils/log-error.js';

export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (error) => {
  logUnexpectedError('Unexpected database connection error.', error);
});

const probePool = new Pool({
  connectionString: env.databaseUrl,
  max: 1,
  connectionTimeoutMillis: 1000,
  statement_timeout: 1000,
  query_timeout: 1000,
  allowExitOnIdle: true,
});

probePool.on('error', (error) => logUnexpectedError('Database health connection error.', error));

let probe: { result: Promise<void>; expiresAt: number } | undefined;

export function checkDatabaseConnection(): Promise<void> {
  if (!env.databaseUrl) return Promise.reject(new Error('DATABASE_URL is not configured'));
  if (probe && Date.now() < probe.expiresAt) return probe.result;

  const current = {
    result: probePool.query('SELECT 1').then(() => undefined),
    expiresAt: Infinity,
  };
  probe = current;
  const cacheResult = () => {
    current.expiresAt = Date.now() + 2000;
  };
  void current.result.then(cacheResult, cacheResult);
  return current.result;
}
