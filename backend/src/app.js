import dotenv from 'dotenv';
import express from 'express';
import pool from './config/db.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());

// Phase 1 health-check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'KhelSetu backend is running',
    environment: process.env.NODE_ENV || 'development',
  });
});

// Database health-check endpoint
app.get('/api/health/db', async (req, res) => {
  try {
    await pool.query('SELECT NOW()');
    res.status(200).json({
      success: true,
      message: 'PostgreSQL connected successfully',
    });
  } catch (err) {
    console.error('Database health check failed:', err.message);
    res.status(500).json({
      success: false,
      message: 'PostgreSQL connection failed',
    });
  }
});

app.listen(PORT, () => {
  console.log(`KhelSetu backend server listening on port ${PORT}`);
});

export default app;
