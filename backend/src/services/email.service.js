'use strict';

const { config } = require('../config/env');

/**
 * Email service adapter.
 * Supports console logging in development/test. Production SMTP transport
 * can be plugged in (e.g., nodemailer) without modifying callers.
 */
async function sendEmail({ to, subject, text, html }) {
  if (config.email.provider === 'console') {
    if (config.nodeEnv !== 'test') {
      console.info(`[EMAIL:CONSOLE] To: ${to} | Subject: ${subject}`);
      if (config.nodeEnv === 'development' && text) {
        console.info(`[EMAIL:BODY] ${text}`);
      }
    }
    return { delivered: true, provider: 'console' };
  }

  // SMTP provider hook — requires SMTP configuration & transport package
  if (config.email.provider === 'smtp') {
    if (!config.email.smtpHost || !config.email.smtpUser || !config.email.smtpPass) {
      throw new Error('SMTP provider selected but SMTP credentials are missing in environment.');
    }
    console.warn(`[EMAIL:SMTP] Transport not yet configured for host ${config.email.smtpHost}; message queued conceptually for ${to}.`);
    return { delivered: false, provider: 'smtp', reason: 'smtp_transport_not_installed' };
  }

  return { delivered: false, provider: config.email.provider };
}

async function sendOtpEmail({ to, otp, purpose, expiresMinutes }) {
  const purposeLabels = {
    email_verification: 'Verify Your Email Address',
    password_reset: 'Password Reset Verification Code',
    login_otp: 'One-Time Login Code',
  };
  const subject = `GearBeacon - ${purposeLabels[purpose] || 'Verification Code'}`;
  const text = `Your GearBeacon verification code is ${otp}. It expires in ${expiresMinutes} minutes. Do not share this code with anyone.`;
  return sendEmail({ to, subject, text });
}

module.exports = { sendEmail, sendOtpEmail };
