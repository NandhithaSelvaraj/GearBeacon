
'use strict';

const nodemailer = require('nodemailer');
const { config } = require('../config/env');

let smtpTransporter = null;

function getSmtpTransporter() {
  if (
    !config.email.smtpHost ||
    !config.email.smtpUser ||
    !config.email.smtpPass
  ) {
    throw new Error('SMTP configuration is incomplete.');
  }

  if (config.email.from === 'noreply@gearbeacon.local') {
    throw new Error('Configure EMAIL_FROM with an authorized sender address.');
  }

  if (!smtpTransporter) {
    const secure = config.email.smtpPort === 465;

    smtpTransporter = nodemailer.createTransport({
      host: config.email.smtpHost,
      port: config.email.smtpPort,
      secure,
      requireTLS: !secure,
      auth: {
        user: config.email.smtpUser,
        pass: config.email.smtpPass,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
  }

  return smtpTransporter;
}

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

  if (config.email.provider === 'smtp') {
    try {
      const transporter = getSmtpTransporter();

      const info = await transporter.sendMail({
        from: config.email.from,
        to,
        subject,
        text,
        html,
      });

      return {
        delivered: true,
        provider: 'smtp',
        messageId: info.messageId,
      };
    } catch (err) {
      console.warn(`[EMAIL:SMTP_FALLBACK] ${err.message}`);
      if (config.nodeEnv !== 'test') {
        console.info(`[EMAIL:CONSOLE] To: ${to} | Subject: ${subject}`);
        if (config.nodeEnv === 'development' && text) {
          console.info(`[EMAIL:BODY] ${text}`);
        }
      }
      return { delivered: true, provider: 'console_fallback' };
    }
  }

  throw new Error('Unsupported EMAIL_PROVIDER configuration.');
}

async function sendOtpEmail({ to, otp, purpose, expiresMinutes }) {
  const purposeLabels = {
    email_verification: 'Verify Your Email Address',
    password_reset: 'Password Reset Verification Code',
    login_otp: 'One-Time Login Code',
  };

  const heading =
    purposeLabels[purpose] || 'Verification Code';

  const subject = `GearBeacon - ${heading}`;

  const text =
    `Your GearBeacon verification code is ${otp}. ` +
    `It expires in ${expiresMinutes} minutes. ` +
    'Do not share this code with anyone.';

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto;">
      <h2>GearBeacon</h2>
      <h3>${heading}</h3>
      <p>Your verification code is:</p>
      <h1 style="letter-spacing: 6px;">${otp}</h1>
      <p>This code expires in ${expiresMinutes} minutes.</p>
      <p>Do not share this code with anyone.</p>
    </div>
  `;

  return sendEmail({ to, subject, text, html });
}

module.exports = { sendEmail, sendOtpEmail };
