import pg from 'pg';
import { config } from '../config/env.js';

const { Pool } = pg;
export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
  application_name: 'alci-connect-api',
});

pool.on('error', error => {
  console.error('Unexpected idle database client error:', error.message);
});
