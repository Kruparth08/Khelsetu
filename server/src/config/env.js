import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().optional().default(''),
  JWT_SECRET: z.string().min(16).default('khelsetu_dev_jwt_secret_change_in_production'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('khelsetu_dev_refresh_secret_change_in_production'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  COOKIE_NAME: z.string().default('khelsetu_token'),
  REFRESH_COOKIE_NAME: z.string().default('khelsetu_refresh'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).optional(),
  TRUST_PROXY: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  EMAIL_PROVIDER: z.enum(['nodemailer', 'resend']).default('nodemailer'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  EMAIL_FROM: z.string().default('noreply@khelsetu.in'),
  RESEND_API_KEY: z.string().optional().default(''),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const data = parsed.data;

if (data.NODE_ENV === 'production' && !data.DATABASE_URL) {
  console.error('DATABASE_URL is required in production mode.');
  process.exit(1);
}

if (
  data.NODE_ENV === 'production' &&
  (data.JWT_SECRET.startsWith('khelsetu_dev_') ||
    data.JWT_REFRESH_SECRET.startsWith('khelsetu_dev_'))
) {
  console.error('Production JWT_SECRET and JWT_REFRESH_SECRET must not use development defaults.');
  process.exit(1);
}

export const env = {
  ...data,
  isDev: data.NODE_ENV === 'development',
  isProd: data.NODE_ENV === 'production',
  corsOrigins: data.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};

export default env;
