import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SQL_PATH = path.resolve(__dirname, '../../migrations/001_sports_events.sql');

async function initDb() {
  const sql = await fs.readFile(SQL_PATH, 'utf8');
  const client = await pool.connect();
  try {
    await client.query(sql);
    console.log('Sports Event Management schema initialized successfully.');
  } finally {
    client.release();
    await pool.end();
  }
}

initDb().catch((err) => {
  console.error('Schema initialization failed:', err.message);
  process.exit(1);
});
