/**
 * Frontend validation helpers mirroring GearBeacon backend Zod schemas.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email) {
  return EMAIL_RE.test(String(email || '').trim());
}

export function isStrongPassword(password) {
  const s = String(password || '');
  return s.length >= 8 && /[A-Z]/.test(s) && /[a-z]/.test(s) && /[0-9]/.test(s);
}

export function validatePasswordMessage(password) {
  const s = String(password || '');
  if (s.length < 8) return 'Password must be at least 8 characters long';
  if (!/[A-Z]/.test(s)) return 'Include at least one uppercase letter';
  if (!/[a-z]/.test(s)) return 'Include at least one lowercase letter';
  if (!/[0-9]/.test(s)) return 'Include at least one number';
  return '';
}

export function isValidPhone(phone) {
  const len = String(phone || '').trim().length;
  return len >= 7 && len <= 20;
}

export function isValidOtp(otp) {
  return /^\d{6}$/.test(String(otp || '').trim());
}

export function mapApiFieldErrors(error) {
  const details = error?.details || error?.response?.data?.error?.details || [];
  const fieldErrors = {};
  if (Array.isArray(details)) {
    details.forEach((d) => {
      if (d?.field) fieldErrors[d.field] = d.message || 'Invalid value';
    });
  }
  return fieldErrors;
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  if (error.userMessage) return error.userMessage;
  return error?.response?.data?.error?.message || error?.message || fallback;
}

export function isAiUnavailableError(error) {
  const code = error?.code || error?.response?.data?.error?.code;
  const status = error?.status || error?.response?.status;
  return status === 503 || ['AI_SERVICE_NOT_CONFIGURED', 'AI_SERVICE_UNREACHABLE'].includes(code);
}
