import nodemailer from 'nodemailer';
import env from './env.js';
import logger from '../utils/logger.js';

export function isEmailConfigured() {
  if (env.EMAIL_PROVIDER === 'resend') {
    return Boolean(env.RESEND_API_KEY);
  }
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

export function createMailTransporter() {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
}

export async function sendMail({ to, subject, html, text }) {
  if (!isEmailConfigured()) {
    logger.warn('Email skipped: email provider credentials not configured', { to, subject });
    return { delivered: false, reason: 'EMAIL_NOT_CONFIGURED' };
  }

  if (env.EMAIL_PROVIDER === 'nodemailer') {
    const transporter = createMailTransporter();
    const info = await transporter.sendMail({
      from: env.EMAIL_FROM,
      to,
      subject,
      text,
      html,
    });
    return { delivered: true, messageId: info.messageId };
  }

  // Resend API hook for Phase 1 notifications
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, html, text }),
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Resend API error: ${errText}`);
  }
  return { delivered: true, data: await response.json() };
}
