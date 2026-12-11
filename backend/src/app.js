import dotenv from 'dotenv';
import express from 'express';
import pool from './config/db.js';
import { errorHandler } from './middleware/auth.js';
import analyticsRoutes from './routes/analytics.routes.js';
import authRoutes from './routes/auth.routes.js';
import budgetSponsorRoutes from './routes/budgetSponsor.routes.js';
import categoryRoutes from './routes/category.routes.js';
import eventRoutes from './routes/event.routes.js';
import galleryFeedbackRoutes from './routes/galleryFeedback.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import registrationRoutes from './routes/registration.routes.js';
import resultCertificateRoutes from './routes/resultCertificate.routes.js';
import scheduleRoutes from './routes/schedule.routes.js';
import volunteerRoutes from './routes/volunteer.routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());

// Basic CORS support for local React dev server
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', process.env.CORS_ORIGIN || '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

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

// Sports Event Management Module APIs
app.use('/api/auth', authRoutes);
app.use('/api', categoryRoutes);
app.use('/api', eventRoutes);
app.use('/api', registrationRoutes);
app.use('/api', paymentRoutes);
app.use('/api', scheduleRoutes);
app.use('/api', volunteerRoutes);
app.use('/api', resultCertificateRoutes);
app.use('/api', budgetSponsorRoutes);
app.use('/api', galleryFeedbackRoutes);
app.use('/api', analyticsRoutes);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`KhelSetu backend server listening on port ${PORT}`);
});

export default app;
