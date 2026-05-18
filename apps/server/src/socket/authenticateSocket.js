import { getSessionFromRequest, serializeUserSession } from '../auth/session.js';

const toSocketUser = (session) => {
  const user = serializeUserSession(session);

  return {
    id: user.id,
    username: user.username,
    role: user.role,
  };
};

function createSocketAuthError(code, message) {
  const error = new Error(message);
  error.code = code;
  error.data = { code, message };
  return error;
}

export function createSocketAuthMiddleware(options = {}) {
  const { database, env, logger } = options;

  if (!database) throw new Error('database is required');
  if (!env) throw new Error('env is required');

  return (socket, next) => {
    try {
      const session = getSessionFromRequest(database, {
        env,
        request: socket.request,
      });

      if (!session) {
        next(createSocketAuthError('UNAUTHENTICATED', 'Login is required.'));
        return;
      }

      socket.data.session = {
        id: session.session_id,
        userId: session.user_id,
        expiresAt: session.expires_at,
      };

      socket.data.user = toSocketUser(session);
      next();
    } catch (error) {
      logger?.error?.('[socket] authentication failed', error);
      next(createSocketAuthError('SOCKET_AUTH_FAILED', 'Socket authentication failed.'));
    }
  };
}
