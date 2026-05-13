import { io } from 'socket.io-client';

export const SOCKET_SERVER_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000';

let socketInstance;

export function getSocketClient() {
  if (!socketInstance) {
    socketInstance = io(SOCKET_SERVER_URL, {
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 4_000,
      timeout: 5_000,
      transports: ['websocket', 'polling'],
    });
  }

  return socketInstance;
}

export function resetSocketClient() {
  if (!socketInstance) return;
  socketInstance.removeAllListeners();
  socketInstance.disconnect();
  socketInstance = undefined;
}
