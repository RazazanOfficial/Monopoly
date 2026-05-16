import { ValidationError } from '../auth/validators.js';

export class ApiError extends Error {
  constructor(statusCode, code, message, details = undefined) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function isClientError(error) {
  return error instanceof ApiError || error instanceof ValidationError;
}

export function toErrorPayload(error) {
  if (error instanceof ApiError) {
    return {
      statusCode: error.statusCode,
      body: {
        ok: false,
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
    };
  }

  if (error instanceof ValidationError) {
    return {
      statusCode: 400,
      body: {
        ok: false,
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
    };
  }

  return {
    statusCode: 500,
    body: {
      ok: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Internal server error.',
      },
    },
  };
}

export function sendErrorResponse(response, error, options = {}) {
  const logger = options.logger || console;
  const payload = toErrorPayload(error);

  if (!isClientError(error)) {
    logger.error?.('[api] unhandled error', error);
  }

  response.status(payload.statusCode).json(payload.body);
}
