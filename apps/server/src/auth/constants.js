export const USER_ROLES = Object.freeze({
  USER: 'user',
  DEVELOPER: 'developer',
  ADMIN: 'admin',
  OWNER: 'owner',
});

export const DEFAULT_USER_ROLE = USER_ROLES.USER;
export const USER_ROLE_VALUES = Object.freeze(Object.values(USER_ROLES));

export const OTP_PURPOSES = Object.freeze({
  REGISTER: 'register',
  PASSWORD_RESET: 'password_reset',
});

export const OTP_CODE_LENGTH = 5;
export const OTP_TTL_MS = 3 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 3 * 60 * 1000;

export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_LENGTH = 22;

export const SESSION_COOKIE_NAME = 'monopoly_session';
export const SESSION_TTL_DAYS = 30;

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 24;
