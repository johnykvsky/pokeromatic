import { useCallback, useEffect, useState } from 'react';
import type { ClientTableState, TableSettings } from '@pokeromatic/shared';
import { socket } from '../lib/socket';
import { playSfx } from '../lib/sounds';

export interface SavedSession {
  roomId: string;
  sessionToken: string;
  name: string;
  avatarId: string;
}

const SESSION_KEY = 'pokeromatic_session';

export function loadSavedSession(): SavedSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SavedSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(data: SavedSession): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
  } catch {
    // ignore storage failures
  }
}

export function clearSavedSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

function getCurrentRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/table\/([A-Za-z0-9]+)/i);
  return match ? match[1].toUpperCase() : null;
}

export function useTableState(initialRoomId: string | null) {
  const [tableState, setTableState] = useState<ClientTableState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kickedReason, setKickedReason] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(socket.connected);

  useEffect(() => {
    const onConnect = () => {
      setIsConnected(true);
      // Auto-reclaim session on reconnect using current URL (works for rooms created/joined from '/')
      const activeRoomId = getCurrentRoomCodeFromUrl() ?? initialRoomId;
      if (activeRoomId) {
        const saved = loadSavedSession();
        if (saved && saved.roomId.toUpperCase() === activeRoomId.toUpperCase()) {
          socket.emit(
            'room:join',
            {
              roomId: saved.roomId,
              name: saved.name,
              avatarId: saved.avatarId,
              sessionToken: saved.sessionToken,
            },
            (res) => {
              if (!res.ok) {
                clearSavedSession();
                setTableState(null);
              }
            }
          );
        }
      }
    };

    const onDisconnect = () => setIsConnected(false);
    const onState = (state: ClientTableState) => {
      setTableState(state);
      setError(null);
    };
    const onError = (payload: { message: string }) => setError(payload.message);
    const onKicked = (payload: { reason: string }) => {
      clearSavedSession();
      setKickedReason(payload.reason);
      setTableState(null);
    };
    const onSfx = (payload: { kind: 'deal' | 'chip' | 'check' | 'fold' | 'win' | 'turn' }) => {
      playSfx(payload.kind);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('table:state', onState);
    socket.on('table:error', onError);
    socket.on('table:kicked', onKicked);
    socket.on('sfx:event', onSfx);

    if (socket.connected) {
      onConnect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('table:state', onState);
      socket.off('table:error', onError);
      socket.off('table:kicked', onKicked);
      socket.off('sfx:event', onSfx);
    };
  }, [initialRoomId]);

  // Periodic HTTP health ping while actively at a table so free-tier hosts (Render/Railway/Koyeb)
  // don't spin down during long WebSocket-only poker sessions.
  const isInTable = tableState !== null;
  useEffect(() => {
    if (!isInTable || !isConnected) return;
    const ping = () => {
      fetch('/api/health', { cache: 'no-store' }).catch(() => {});
    };
    const id = window.setInterval(ping, 4 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [isInTable, isConnected]);

  const createRoom = useCallback(
    (name: string, avatarId: string, settings?: Partial<TableSettings>, botCount?: number) =>
      new Promise<{ ok: boolean; roomId?: string; error?: string }>((resolve) => {
        socket.emit('room:create', { name, avatarId, settings, botCount }, (res) => {
          if (res.ok) {
            saveSession({ roomId: res.roomId, sessionToken: res.sessionToken, name, avatarId });
            resolve({ ok: true, roomId: res.roomId });
          } else {
            resolve({ ok: false, error: res.error });
          }
        });
      }),
    []
  );

  const joinRoom = useCallback(
    (roomId: string, name: string, avatarId: string) =>
      new Promise<{ ok: boolean; error?: string }>((resolve) => {
        const saved = loadSavedSession();
        const sessionToken =
          saved && saved.roomId.toUpperCase() === roomId.toUpperCase()
            ? saved.sessionToken
            : undefined;

        socket.emit('room:join', { roomId, name, avatarId, sessionToken }, (res) => {
          if (res.ok) {
            saveSession({
              roomId: roomId.toUpperCase(),
              sessionToken: res.sessionToken,
              name,
              avatarId,
            });
            resolve({ ok: true });
          } else {
            resolve({ ok: false, error: res.error });
          }
        });
      }),
    []
  );

  const leaveRoom = useCallback(() => {
    socket.emit('room:leave');
    clearSavedSession();
    setTableState(null);
  }, []);

  return {
    tableState,
    error,
    clearError: () => setError(null),
    kickedReason,
    isConnected,
    createRoom,
    joinRoom,
    leaveRoom,
  };
}
