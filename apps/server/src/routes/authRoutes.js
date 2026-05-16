import { Router } from 'express';
import {
  getAuthenticatedUser,
  loginWithPassword,
  logoutCurrentSession,
  requestPasswordResetOtp,
  resetPasswordWithOtp,
} from '../auth/authService.js';
import { requestRegistrationOtp, verifyRegistrationOtp } from '../auth/registrationService.js';
import { clearSessionCookie, setSessionCookie } from '../auth/session.js';
import { sendErrorResponse } from '../http/errors.js';

export function createAuthRouter(options = {}) {
  const { database, env, smsProvider, logger } = options;
  const router = Router();

  router.post('/register/request-otp', async (request, response) => {
    try {
      const result = await requestRegistrationOtp({
        database,
        env,
        smsProvider,
        input: request.body,
      });

      response.status(201).json(result);
    } catch (error) {
      sendErrorResponse(response, error, { logger });
    }
  });

  router.post('/register/verify', (request, response) => {
    try {
      const result = verifyRegistrationOtp({
        database,
        env,
        input: request.body,
        request,
      });

      setSessionCookie(response, result.session, env);
      response.status(201).json({
        ok: true,
        message: result.message,
        user: result.user,
      });
    } catch (error) {
      sendErrorResponse(response, error, { logger });
    }
  });

  router.post('/login', (request, response) => {
    try {
      const result = loginWithPassword({
        database,
        env,
        input: request.body,
        request,
      });

      setSessionCookie(response, result.session, env);
      response.json({
        ok: true,
        message: result.message,
        user: result.user,
      });
    } catch (error) {
      sendErrorResponse(response, error, { logger });
    }
  });

  router.get('/me', (request, response) => {
    try {
      const result = getAuthenticatedUser({ database, env, request });
      response.json(result);
    } catch (error) {
      sendErrorResponse(response, error, { logger });
    }
  });

  router.post('/logout', (request, response) => {
    try {
      const result = logoutCurrentSession({ database, env, request });
      clearSessionCookie(response, env);
      response.json(result);
    } catch (error) {
      sendErrorResponse(response, error, { logger });
    }
  });

  router.post('/password/forgot/request-otp', async (request, response) => {
    try {
      const result = await requestPasswordResetOtp({
        database,
        env,
        smsProvider,
        input: request.body,
      });

      response.json(result);
    } catch (error) {
      sendErrorResponse(response, error, { logger });
    }
  });

  router.post('/password/forgot/reset', (request, response) => {
    try {
      const result = resetPasswordWithOtp({
        database,
        env,
        input: request.body,
      });

      response.json(result);
    } catch (error) {
      sendErrorResponse(response, error, { logger });
    }
  });

  return router;
}
