import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_BLIND_LEVELS,
  INPUT_LIMITS,
  parseStrictInt,
  type BlindLevel,
} from '@pokerosan/shared';
import { BlindLevelsPage } from './components/BlindLevelsPage';
import { LobbyPage } from './components/LobbyPage';
import { PasswordGatePage } from './components/PasswordGatePage';
import { TablePage } from './components/TablePage';
import { VersionBadge } from './components/VersionBadge';
import { useTableState } from './hooks/useTableState';
import { useTheme } from './hooks/useTheme';
import { socket } from './lib/socket';

function extractRoomCodeFromPath(): string | null {
  const match = window.location.pathname.match(/^\/table\/([A-Za-z0-9]+)/i);
  return match ? match[1].toUpperCase() : null;
}

const LEGACY_DEFAULT_LEVELS: BlindLevel[] = [
  { smallBlind: 10, bigBlind: 20, durationMinutes: 10 },
  { smallBlind: 20, bigBlind: 40, durationMinutes: 10 },
  { smallBlind: 40, bigBlind: 80, durationMinutes: 0 },
];

const BLIND_LEVELS_STORAGE_KEY = 'pokerosan_blind_levels_v1';

function isValidBlindLevels(value: unknown): value is BlindLevel[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= 10 &&
    value.every((item) => {
      if (!item || typeof item !== 'object') return false;
      const lvl = item as Partial<BlindLevel>;
      const sb = parseStrictInt(
        lvl.smallBlind,
        INPUT_LIMITS.MIN_SMALL_BLIND,
        INPUT_LIMITS.MAX_BLIND
      );
      const bb = parseStrictInt(
        lvl.bigBlind,
        INPUT_LIMITS.MIN_BIG_BLIND,
        INPUT_LIMITS.MAX_BLIND
      );
      const dur = parseStrictInt(
        lvl.durationMinutes,
        INPUT_LIMITS.MIN_LEVEL_DURATION_MINUTES,
        INPUT_LIMITS.MAX_LEVEL_DURATION_MINUTES
      );
      return sb !== null && bb !== null && bb >= sb && dur !== null;
    })
  );
}

function areSameBlindLevels(a: BlindLevel[], b: BlindLevel[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (lvl, idx) =>
        lvl.smallBlind === b[idx].smallBlind &&
        lvl.bigBlind === b[idx].bigBlind &&
        lvl.durationMinutes === b[idx].durationMinutes
    )
  );
}

function loadLocalBlindLevels(): BlindLevel[] | null {
  try {
    const raw = localStorage.getItem(BLIND_LEVELS_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidBlindLevels(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function saveLocalBlindLevels(levels: BlindLevel[]): void {
  try {
    localStorage.setItem(BLIND_LEVELS_STORAGE_KEY, JSON.stringify(levels));
  } catch {
    // ignore storage failures
  }
}

export function App() {
  useTheme();
  const initialRoomCode = useMemo(() => extractRoomCodeFromPath(), []);
  const [authStatus, setAuthStatus] = useState<'loading' | 'locked' | 'authenticated'>('loading');
  const [slowWakeUp, setSlowWakeUp] = useState(false);
  const {
    tableState,
    error,
    clearError,
    kickedReason,
    isConnected,
    createRoom,
    joinRoom,
    leaveRoom,
  } = useTableState(initialRoomCode);

  const [savedBlindLevels, setSavedBlindLevels] = useState<BlindLevel[]>(() => {
    const local = loadLocalBlindLevels();
    if (!local || areSameBlindLevels(local, LEGACY_DEFAULT_LEVELS)) {
      return DEFAULT_BLIND_LEVELS.map((l) => ({ ...l }));
    }
    return local;
  });
  const [showBlindLevels, setShowBlindLevels] = useState(false);

  useEffect(() => {
    if (authStatus !== 'loading') {
      setSlowWakeUp(false);
      return;
    }
    const timer = window.setTimeout(() => setSlowWakeUp(true), 4000);
    return () => window.clearTimeout(timer);
  }, [authStatus]);

  useEffect(() => {
    let cancelled = false;
    let retryTimer: number | undefined;

    const checkAuth = () => {
      fetch('/api/auth/status', { cache: 'no-store', credentials: 'same-origin' })
        .then((r) => {
          if (!r.ok) throw new Error('Auth status unavailable');
          return r.json();
        })
        .then((data: { required?: boolean; authenticated?: boolean }) => {
          if (cancelled) return;
          if (!data.required || data.authenticated) {
            setAuthStatus('authenticated');
          } else {
            setAuthStatus('locked');
          }
        })
        .catch(() => {
          if (!cancelled) {
            retryTimer = window.setTimeout(checkAuth, 2000);
          }
        });
    };

    checkAuth();

    return () => {
      cancelled = true;
      if (retryTimer !== undefined) {
        window.clearTimeout(retryTimer);
      }
    };
  }, []);

  useEffect(() => {
    if (authStatus !== 'authenticated') return;

    const handleConnectError = (err: Error) => {
      if (err.message === 'AUTH_REQUIRED') {
        socket.disconnect();
        setAuthStatus('locked');
      }
    };

    socket.on('connect_error', handleConnectError);
    if (!socket.connected) {
      socket.connect();
    }

    fetch('/api/blind-levels', { credentials: 'same-origin' })
      .then((r) => {
        if (r.status === 401) {
          socket.disconnect();
          setAuthStatus('locked');
          return null;
        }
        return r.json();
      })
      .then((data: { blindLevels?: BlindLevel[] } | null) => {
        if (!data || !isValidBlindLevels(data.blindLevels)) return;
        const localLevels = loadLocalBlindLevels();
        const localIsDefault =
          !localLevels ||
          areSameBlindLevels(localLevels, DEFAULT_BLIND_LEVELS) ||
          areSameBlindLevels(localLevels, LEGACY_DEFAULT_LEVELS);
        // On ephemeral hosts (like Render Free), restore custom browser-saved levels
        // if the server reset back to defaults after sleeping/redeploying.
        if (
          localLevels &&
          !localIsDefault &&
          areSameBlindLevels(data.blindLevels, DEFAULT_BLIND_LEVELS)
        ) {
          setSavedBlindLevels(localLevels);
          fetch('/api/blind-levels', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ blindLevels: localLevels }),
          }).catch(() => {});
        } else {
          setSavedBlindLevels(data.blindLevels);
          saveLocalBlindLevels(data.blindLevels);
        }
      })
      .catch(() => {});

    return () => {
      socket.off('connect_error', handleConnectError);
    };
  }, [authStatus]);

  const handleSaveBlindLevels = async (levels: BlindLevel[]) => {
    saveLocalBlindLevels(levels);
    try {
      const res = await fetch('/api/blind-levels', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ blindLevels: levels }),
      });
      const data = (await res.json()) as { blindLevels?: BlindLevel[] };
      const finalLevels = data.blindLevels ?? levels;
      saveLocalBlindLevels(finalLevels);
      setSavedBlindLevels(finalLevels);
      if (tableState) {
        socket.emit('host:updateSettings', { blindLevels: finalLevels });
      }
    } catch {
      setSavedBlindLevels(levels);
      if (tableState) {
        socket.emit('host:updateSettings', { blindLevels: levels });
      }
    }
  };

  const handleCreate = async (
    name: string,
    avatarId: string,
    settings?: Parameters<typeof createRoom>[2],
    botCount?: number
  ) => {
    const res = await createRoom(name, avatarId, settings, botCount);
    if (res.ok && res.roomId) {
      window.history.replaceState(null, '', `/table/${res.roomId}`);
    }
    return res;
  };

  const handleJoin = async (roomId: string, name: string, avatarId: string) => {
    const res = await joinRoom(roomId, name, avatarId);
    if (res.ok) {
      window.history.replaceState(null, '', `/table/${roomId.toUpperCase()}`);
    }
    return res;
  };

  const handleLeave = () => {
    leaveRoom();
    window.history.replaceState(null, '', '/');
  };

  const renderPage = () => {
    if (authStatus === 'loading') {
      return (
        <div className="app-canvas flex min-h-dvh items-center justify-center p-4">
          <div className="flex max-w-xs flex-col items-center gap-3 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--accent-border)] bg-[var(--bg-surface)] text-2xl text-[var(--accent)] shadow-[var(--shadow-card)]">
              ♠
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
              Opening Card Room...
            </p>
            {slowWakeUp && (
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                Waking up the server — the first visit after idle can take 30–60 seconds.
              </p>
            )}
          </div>
        </div>
      );
    }

    if (authStatus === 'locked') {
      return (
        <PasswordGatePage
          inviteRoomCode={initialRoomCode}
          onAuthenticated={() => setAuthStatus('authenticated')}
        />
      );
    }

    if (showBlindLevels) {
      return (
        <BlindLevelsPage
          initialLevels={tableState ? tableState.settings.blindLevels : savedBlindLevels}
          onSave={handleSaveBlindLevels}
          onBack={() => setShowBlindLevels(false)}
        />
      );
    }

    if (kickedReason) {
      return (
        <div className="app-canvas flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)]">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">Removed from Table</h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{kickedReason}</p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="btn-primary mt-5 rounded-xl px-5 py-2.5 text-sm font-bold transition cursor-pointer"
            >
              Return to Lobby
            </button>
          </div>
        </div>
      );
    }

    if (!tableState) {
      return (
        <LobbyPage
          initialRoomCode={initialRoomCode}
          isConnected={isConnected}
          blindLevels={savedBlindLevels}
          onOpenBlindLevels={() => setShowBlindLevels(true)}
          onCreateRoom={handleCreate}
          onJoinRoom={handleJoin}
        />
      );
    }

    return (
      <TablePage
        tableState={tableState}
        error={error}
        onClearError={clearError}
        onLeave={handleLeave}
        onOpenBlindLevels={() => setShowBlindLevels(true)}
      />
    );
  };

  const isTableView =
    authStatus === 'authenticated' && !showBlindLevels && !kickedReason && Boolean(tableState);

  return (
    <>
      {renderPage()}
      {!isTableView && <VersionBadge className="fixed bottom-1.5 right-2.5 z-50" />}
    </>
  );
}

export default App;
