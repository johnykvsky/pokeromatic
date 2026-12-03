import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@pokeromatic/shared';

export type TypedClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export const socket: TypedClientSocket = io({
  autoConnect: false,
  withCredentials: true,
  transports: ['polling', 'websocket'],
  timeout: 15_000,
  reconnectionDelay: 500,
  reconnectionDelayMax: 4_000,
});

// Wake up browser-throttled reconnect timers immediately when returning to the tab or regaining network
let needsReconnectNudge = false;
let lastNudgeMs = 0;

socket.on('connect', () => {
  needsReconnectNudge = false;
});
socket.on('connect_error', () => {
  needsReconnectNudge = true;
});
socket.on('disconnect', () => {
  needsReconnectNudge = true;
});

if (typeof window !== 'undefined') {
  const nudgeReconnect = () => {
    const now = Date.now();
    if (!socket.active || socket.connected || !needsReconnectNudge || now - lastNudgeMs < 500) {
      return;
    }
    lastNudgeMs = now;
    socket.disconnect().connect();
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      nudgeReconnect();
    }
  });
  window.addEventListener('focus', nudgeReconnect);
  window.addEventListener('online', nudgeReconnect);
}
