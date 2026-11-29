import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config({ quiet: true });

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const productionDatabaseUrl = process.env.DATABASE_URL;

if (!testDatabaseUrl || !productionDatabaseUrl) {
  throw new Error('Database configuration is missing.');
}

const testUrl = new URL(testDatabaseUrl);
const productionUrl = new URL(productionDatabaseUrl);

if (testUrl.hostname.replace('-pooler', '') === productionUrl.hostname.replace('-pooler', '')) {
  throw new Error('Database tests require a separate database endpoint.');
}

if (testUrl.pathname !== '/greencharge_test') {
  throw new Error('Database tests require the dedicated greencharge_test database.');
}

export const testPool = new Pool({
  connectionString: testDatabaseUrl,
  max: 5,
  connectionTimeoutMillis: 10000,
});
