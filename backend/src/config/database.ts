import { Pool } from 'pg';
import { env } from './env.js';

export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (error) => {
  console.error('Unexpected database error:', error.message);
});

export async function checkDatabaseConnection(): Promise<void> {
  if (!env.databaseUrl) {
    throw new Error('DATABASE_URL is not configured');
  }

  await pool.query('SELECT 1');
}