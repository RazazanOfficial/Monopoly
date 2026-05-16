import { Router } from 'express';
import { requestRegistrationOtp } from '../auth/registrationService.js';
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

  return router;
}
