const buildSocketUser = (socket) => ({
  id: socket.data.user.id,
  username: socket.data.user.username,
  role: socket.data.user.role,
});

const buildSocketSnapshot = (socket) => ({
  socketId: socket.id,
  transport: socket.conn.transport.name,
  serverTime: new Date().toISOString(),
  user: buildSocketUser(socket),
});

export function registerSocketHandlers(io, options = {}) {
  const logger = options.logger || console;

  io.on('connection', (socket) => {
    const connectedAt = Date.now();
    const snapshot = buildSocketSnapshot(socket);

    logger.log?.(`[socket] connected ${socket.id} user=${socket.data.user.id} via ${socket.conn.transport.name}`);

    socket.emit('server:welcome', {
      ...snapshot,
      message: 'Monopoly realtime server connected.',
    });

    socket.on('client:ping', (payload = {}, ack) => {
      const response = {
        ok: true,
        event: 'server:pong',
        socketId: socket.id,
        serverTime: new Date().toISOString(),
        payload,
      };

      socket.emit('server:pong', response);
      if (typeof ack === 'function') ack(response);
    });

    socket.on('disconnect', (reason) => {
      const connectedForMs = Date.now() - connectedAt;
      logger.log?.(`[socket] disconnected ${socket.id}; reason=${reason}; connectedForMs=${connectedForMs}`);
    });
  });
}
