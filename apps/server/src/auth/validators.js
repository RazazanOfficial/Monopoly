import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from './constants.js';

const PHONE_WITH_ZERO_PATTERN = /^09\d{9}$/;
const PHONE_WITHOUT_ZERO_PATTERN = /^9\d{9}$/;
const USERNAME_PATTERN = /^[\p{L}\p{N}_-]+$/u;

export class ValidationError extends Error {
  constructor(code, message, details = undefined) {
    super(message);
    this.name = 'ValidationError';
    this.code = code;
    this.details = details;
  }
}

export function normalizeIranPhoneNumber(input) {
  const compact = String(input ?? '').trim().replace(/[\s-]/g, '');

  if (PHONE_WITH_ZERO_PATTERN.test(compact)) return compact;
  if (PHONE_WITHOUT_ZERO_PATTERN.test(compact)) return `0${compact}`;

  throw new ValidationError(
    'INVALID_PHONE_NUMBER',
    'Iran mobile number must start with 09 or 9 and contain 10 or 11 digits.',
  );
}

export function normalizeUsername(input) {
  const username = String(input ?? '').trim();

  if (username.length < USERNAME_MIN_LENGTH || username.length > USERNAME_MAX_LENGTH) {
    throw new ValidationError(
      'INVALID_USERNAME_LENGTH',
      `Username must be between ${USERNAME_MIN_LENGTH} and ${USERNAME_MAX_LENGTH} characters.`,
    );
  }

  if (!USERNAME_PATTERN.test(username)) {
    throw new ValidationError(
      'INVALID_USERNAME_CHARACTERS',
      'Username can only contain letters, numbers, underscore, and dash.',
    );
  }

  return username;
}

export function validatePassword(password, confirmPassword = password) {
  const value = String(password ?? '');
  const confirmation = String(confirmPassword ?? '');
  const errors = [];

  if (value !== confirmation) errors.push('PASSWORD_CONFIRMATION_MISMATCH');
  if (value.length < PASSWORD_MIN_LENGTH) errors.push('PASSWORD_TOO_SHORT');
  if (value.length > PASSWORD_MAX_LENGTH) errors.push('PASSWORD_TOO_LONG');
  if (!/[a-z]/.test(value)) errors.push('PASSWORD_REQUIRES_LOWERCASE');
  if (!/[A-Z]/.test(value)) errors.push('PASSWORD_REQUIRES_UPPERCASE');
  if (!/\d/.test(value)) errors.push('PASSWORD_REQUIRES_NUMBER');
  if (!/[^A-Za-z0-9]/.test(value)) errors.push('PASSWORD_REQUIRES_SYMBOL');

  if (errors.length > 0) {
    throw new ValidationError('INVALID_PASSWORD', 'Password does not meet the required policy.', {
      errors,
      minLength: PASSWORD_MIN_LENGTH,
      maxLength: PASSWORD_MAX_LENGTH,
    });
  }

  return value;
}

export function validateOtpCode(input, length) {
  const code = String(input ?? '').trim();
  if (!new RegExp(`^\\d{${length}}$`).test(code)) {
    throw new ValidationError('INVALID_OTP_CODE', `OTP code must be exactly ${length} digits.`);
  }

  return code;
}
