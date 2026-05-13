import { useCallback, useEffect, useMemo, useState } from 'react';
import { SOCKET_SERVER_URL, getSocketClient } from '../network/socketClient.js';

const INITIAL_STATE = {
  status: 'idle',
  socketId: null,
  transport: null,
  error: null,
  latencyMs: null,
  lastPongAt: null,
  serverTime: null,
};

export function useSocketConnection() {
  const socket = useMemo(() => getSocketClient(), []);
  const [state, setState] = useState(INITIAL_STATE);

  useEffect(() => {
    const handleConnect = () => {
      setState((current) => ({
        ...current,
        status: 'connected',
        socketId: socket.id,
        transport: socket.io.engine?.transport?.name || null,
        error: null,
      }));
    };

    const handleDisconnect = (reason) => {
      setState((current) => ({
        ...current,
        status: 'disconnected',
        socketId: null,
        transport: null,
        error: reason || null,
      }));
    };

    const handleConnectError = (error) => {
      setState((current) => ({
        ...current,
        status: 'error',
        socketId: null,
        transport: null,
        error: error?.message || 'connection error',
      }));
    };

    const handleWelcome = (payload = {}) => {
      setState((current) => ({
        ...current,
        status: socket.connected ? 'connected' : current.status,
        socketId: payload.socketId || socket.id || current.socketId,
        transport: payload.transport || current.transport,
        serverTime: payload.serverTime || current.serverTime,
      }));
    };

    const handlePong = (payload = {}) => {
      setState((current) => ({
        ...current,
        lastPongAt: new Date().toISOString(),
        serverTime: payload.serverTime || current.serverTime,
      }));
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('server:welcome', handleWelcome);
    socket.on('server:pong', handlePong);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('server:welcome', handleWelcome);
      socket.off('server:pong', handlePong);
    };
  }, [socket]);

  const connect = useCallback(() => {
    if (socket.connected) return;
    setState((current) => ({ ...current, status: 'connecting', error: null }));
    socket.connect();
  }, [socket]);

  const disconnect = useCallback(() => {
    socket.disconnect();
    setState((current) => ({
      ...current,
      status: 'disconnected',
      socketId: null,
      transport: null,
      latencyMs: null,
    }));
  }, [socket]);

  const ping = useCallback(() => {
    if (!socket.connected) {
      setState((current) => ({ ...current, error: 'Socket is not connected.' }));
      return;
    }

    const startedAt = performance.now();
    socket.timeout(3_000).emit('client:ping', { clientTime: new Date().toISOString() }, (error, response = {}) => {
      if (error) {
        setState((current) => ({ ...current, error: 'Ping timed out.' }));
        return;
      }

      setState((current) => ({
        ...current,
        latencyMs: Math.round(performance.now() - startedAt),
        lastPongAt: new Date().toISOString(),
        serverTime: response.serverTime || current.serverTime,
        error: null,
      }));
    });
  }, [socket]);

  return {
    ...state,
    serverUrl: SOCKET_SERVER_URL,
    isConnected: state.status === 'connected',
    connect,
    disconnect,
    ping,
  };
}
