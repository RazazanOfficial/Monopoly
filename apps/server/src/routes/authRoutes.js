import { Router } from 'express';
import { requestRegistrationOtp, verifyRegistrationOtp } from '../auth/registrationService.js';
import { sendErrorResponse } from '../http/errors.js';
import { setSessionCookie } from '../auth/session.js';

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

  return router;
}
