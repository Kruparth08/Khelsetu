import pool from './db.js';

async function testConnection() {
  let client;
  try {
    client = await pool.connect();
    const timeResult = await client.query('SELECT NOW() AS current_time');
    const versionResult = await client.query('SELECT version() AS pg_version');

    console.log('PostgreSQL connected successfully!');
    console.log('Server Time:', timeResult.rows[0].current_time);
    console.log('PostgreSQL Version:', versionResult.rows[0].pg_version);
  } catch (err) {
    console.error('PostgreSQL connection failed:', err.message);
    process.exitCode = 1;
  } finally {
    if (client) {
      client.release();
    }
    await pool.end();
  }
}

testConnection();
