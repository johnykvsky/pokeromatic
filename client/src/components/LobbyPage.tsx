import { useEffect, useState } from 'react';
import { Dices, SlidersHorizontal } from 'lucide-react';
import {
  AVATARS,
  INPUT_LIMITS,
  parseStrictInt,
  sanitizeDigitsOnly,
  sanitizePlayerName,
  sanitizeRoomCode,
  toSafeInt,
  type BlindLevel,
  type MessagePacksResponse,
  type TableSettings,
} from '@pokerosan/shared';
import { AvatarPicker } from './AvatarPicker';
import { ThemeSwitcher } from './ThemeSwitcher';

const RANDOM_ADJECTIVES = [
  'Lucky',
  'Sly',
  'Bold',
  'Calm',
  'Wild',
  'Sharp',
  'Cool',
  'Swift',
  'Gold',
  'Royal',
  'Smooth',
  'Velvet',
];

const RANDOM_NOUNS = [
  'Fox',
  'Shark',
  'Wolf',
  'Hawk',
  'King',
  'Jack',
  'Rook',
  'Bluff',
  'Chip',
  'Spade',
  'Flop',
  'River',
];

function generateRandomName(): string {
  const adj = RANDOM_ADJECTIVES[Math.floor(Math.random() * RANDOM_ADJECTIVES.length)];
  const noun = RANDOM_NOUNS[Math.floor(Math.random() * RANDOM_NOUNS.length)];
  return `${adj} ${noun}`;
}

function pickRandomAvatarId(): string {
  return AVATARS[Math.floor(Math.random() * AVATARS.length)].id;
}

function formatPackLabel(pack: string): string {
  return pack
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

interface LobbyPageProps {
  initialRoomCode: string | null;
  isConnected: boolean;
  blindLevels: BlindLevel[];
  onOpenBlindLevels: () => void;
  onCreateRoom: (
    name: string,
    avatarId: string,
    settings?: Partial<TableSettings>,
    botCount?: number
  ) => Promise<{ ok: boolean; roomId?: string; error?: string }>;
  onJoinRoom: (
    roomId: string,
    name: string,
    avatarId: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function LobbyPage({
  initialRoomCode,
  isConnected,
  blindLevels,
  onOpenBlindLevels,
  onCreateRoom,
  onJoinRoom,
}: LobbyPageProps) {
  const [mode, setMode] = useState<'create' | 'join'>(initialRoomCode ? 'join' : 'create');
  const [name, setName] = useState(() => generateRandomName());
  const [avatarId, setAvatarId] = useState(() => pickRandomAvatarId());
  const [roomCode, setRoomCode] = useState(sanitizeRoomCode(initialRoomCode ?? ''));
  const [startingStackInput, setStartingStackInput] = useState('1000');
  const [turnTimerInput, setTurnTimerInput] = useState('30');
  const [botCount, setBotCount] = useState(0);
  const [winningCountEnabled, setWinningCountEnabled] = useState(false);
  const [winningCountInput, setWinningCountInput] = useState('25');
  const [customRebuy, setCustomRebuy] = useState(false);
  const [availablePacks, setAvailablePacks] = useState<MessagePacksResponse>({
    crowd: ['none', 'standard'],
    botChat: ['none', 'standard'],
  });
  const [crowdPack, setCrowdPack] = useState('standard');
  const [botChatPack, setBotChatPack] = useState('standard');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/message-packs')
      .then((r) => r.json())
      .then((data: Partial<MessagePacksResponse>) => {
        const crowd =
          Array.isArray(data.crowd) && data.crowd.length > 0 ? data.crowd : ['standard'];
        const botChat =
          Array.isArray(data.botChat) && data.botChat.length > 0 ? data.botChat : ['standard'];
        setAvailablePacks({ crowd, botChat });
        setCrowdPack((prev) => (crowd.includes(prev) ? prev : crowd[0]));
        setBotChatPack((prev) => (botChat.includes(prev) ? prev : botChat[0]));
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedName = sanitizePlayerName(name);
    if (!trimmedName) {
      setError('Please enter your display name.');
      return;
    }

    if (mode === 'create') {
      const parsedStartingStack = parseStrictInt(
        startingStackInput,
        INPUT_LIMITS.MIN_STARTING_STACK,
        INPUT_LIMITS.MAX_STARTING_STACK
      );
      if (parsedStartingStack === null) {
        setError(
          `Starting stack must be a whole number between ${INPUT_LIMITS.MIN_STARTING_STACK} and ${INPUT_LIMITS.MAX_STARTING_STACK.toLocaleString()}.`
        );
        return;
      }

      const parsedTurnTimer = parseStrictInt(
        turnTimerInput,
        INPUT_LIMITS.MIN_TURN_TIMER_SECONDS,
        INPUT_LIMITS.MAX_TURN_TIMER_SECONDS
      );
      if (parsedTurnTimer === null) {
        setError(
          `Turn timer must be a whole number between ${INPUT_LIMITS.MIN_TURN_TIMER_SECONDS} and ${INPUT_LIMITS.MAX_TURN_TIMER_SECONDS} seconds.`
        );
        return;
      }

      let parsedWinTarget = 0;
      if (winningCountEnabled) {
        const target = parseStrictInt(
          winningCountInput,
          INPUT_LIMITS.MIN_WINNING_COUNT_TARGET,
          INPUT_LIMITS.MAX_WINNING_COUNT_TARGET
        );
        if (target === null) {
          setError(
            `Winning count target must be a whole number between ${INPUT_LIMITS.MIN_WINNING_COUNT_TARGET} and ${INPUT_LIMITS.MAX_WINNING_COUNT_TARGET}.`
          );
          return;
        }
        parsedWinTarget = target;
      }

      const safeBotCount = toSafeInt(
        botCount,
        0,
        INPUT_LIMITS.MIN_BOT_COUNT,
        INPUT_LIMITS.MAX_BOT_COUNT
      );

      setSubmitting(true);
      const firstLevel = blindLevels[0] ?? { smallBlind: 10, bigBlind: 20, durationMinutes: 0 };
      const res = await onCreateRoom(
        trimmedName,
        avatarId,
        {
          smallBlind: firstLevel.smallBlind,
          bigBlind: firstLevel.bigBlind,
          startingStack: parsedStartingStack,
          turnTimerSeconds: parsedTurnTimer,
          blindLevels,
          crowdPack,
          botChatPack,
          winningCountTarget: parsedWinTarget,
          customRebuy,
        },
        safeBotCount
      );
      if (!res.ok) setError(res.error ?? 'Failed to create table.');
    } else {
      const code = sanitizeRoomCode(roomCode);
      if (!code) {
        setError('Please enter a valid alphanumeric table code.');
        return;
      }
      setSubmitting(true);
      const res = await onJoinRoom(code, trimmedName, avatarId);
      if (!res.ok) setError(res.error ?? 'Failed to join table.');
    }
    setSubmitting(false);
  };

  return (
    <div className="app-canvas flex min-h-dvh items-center justify-center px-3 py-5 sm:px-4 sm:py-8">
      <div className="w-full max-w-[560px] rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7 shadow-[var(--shadow-card)]">
        {/* Header: Brand + In-App Theme Switcher */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] text-xl text-[var(--accent)]">
              ♠
            </div>
            <div>
              <h1 className="text-[19px] font-extrabold tracking-tight text-[var(--text-primary)] leading-tight">
                Pokerosan
              </h1>
              <p className="mt-0.5 text-xs font-medium text-[var(--text-secondary)]">
                10-Seat No-Limit Hold&apos;em · Live Voice
              </p>
            </div>
          </div>

          <ThemeSwitcher />
        </div>

        {/* Host / Join Segmented Switch */}
        <div className="mb-5 grid grid-cols-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('create');
              setError(null);
            }}
            className={`rounded-lg py-2 text-[13px] font-semibold transition cursor-pointer ${
              mode === 'create'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Host a Table
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('join');
              setError(null);
            }}
            className={`rounded-lg py-2 text-[13px] font-semibold transition cursor-pointer ${
              mode === 'join'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Join a Table
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Display Name */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
              Display Name
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={28}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Velvet Fox"
                className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13.5px] font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition focus:border-[var(--accent)] focus:ring-3 focus:ring-[var(--accent-soft)]"
              />
              <button
                type="button"
                title="Randomize name & emblem"
                onClick={() => {
                  setName(generateRandomName());
                  setAvatarId(pickRandomAvatarId());
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition cursor-pointer"
              >
                <Dices className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Club Emblem */}
          <div>
            <AvatarPicker selectedId={avatarId} onSelect={setAvatarId} />
          </div>

          {mode === 'join' ? (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                Table Code
              </label>
              <input
                type="text"
                maxLength={INPUT_LIMITS.MAX_ROOM_CODE_LENGTH}
                value={roomCode}
                onChange={(e) => setRoomCode(sanitizeRoomCode(e.target.value))}
                placeholder="e.g. K7M9P2"
                className="font-mono-code h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-sm font-bold uppercase tracking-[0.2em] text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition focus:border-[var(--accent)] focus:ring-3 focus:ring-[var(--accent-soft)]"
              />
            </div>
          ) : (
            <div className="space-y-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <label className="text-[11.5px] font-semibold text-[var(--text-secondary)]">
                  Starting Stack
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={8}
                    value={startingStackInput}
                    onChange={(e) => setStartingStackInput(sanitizeDigitsOnly(e.target.value, 8))}
                    className="no-spinner tabular-nums-club mt-1 h-9 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 text-[13px] font-semibold text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] focus:ring-3 focus:ring-[var(--accent-soft)]"
                  />
                </label>
                <label className="text-[11.5px] font-semibold text-[var(--text-secondary)]">
                  Turn Timer (s)
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={3}
                    value={turnTimerInput}
                    onChange={(e) => setTurnTimerInput(sanitizeDigitsOnly(e.target.value, 3))}
                    className="no-spinner tabular-nums-club mt-1 h-9 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 text-[13px] font-semibold text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] focus:ring-3 focus:ring-[var(--accent-soft)]"
                  />
                </label>
                <label className="col-span-2 sm:col-span-1 text-[11.5px] font-semibold text-[var(--text-secondary)]">
                  Bot Players
                  <select
                    value={botCount}
                    onChange={(e) =>
                      setBotCount(
                        toSafeInt(
                          e.target.value,
                          0,
                          INPUT_LIMITS.MIN_BOT_COUNT,
                          INPUT_LIMITS.MAX_BOT_COUNT
                        )
                      )
                    }
                    className="mt-1 h-9 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 text-[13px] font-semibold text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] cursor-pointer"
                  >
                    <option value={0}>0 (None)</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                      <option key={n} value={n}>
                        {n} Bot{n > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="text-[11.5px] font-semibold text-[var(--text-secondary)]">
                  Crowd Messages
                  <select
                    value={crowdPack}
                    onChange={(e) => setCrowdPack(e.target.value)}
                    className="mt-1 h-9 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 text-[13px] font-semibold text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] cursor-pointer"
                  >
                    {availablePacks.crowd.map((pack) => (
                      <option key={pack} value={pack}>
                        {formatPackLabel(pack)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[11.5px] font-semibold text-[var(--text-secondary)]">
                  Bot Messages
                  <select
                    value={botChatPack}
                    onChange={(e) => setBotChatPack(e.target.value)}
                    className="mt-1 h-9 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 text-[13px] font-semibold text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] cursor-pointer"
                  >
                    {availablePacks.botChat.map((pack) => (
                      <option key={pack} value={pack}>
                        {formatPackLabel(pack)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Clean Grouped Toggle List */}
              <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                {/* Winning count game */}
                <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div>
                    <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                      Winning count game
                    </div>
                    <div className="text-[11.5px] text-[var(--text-muted)]">
                      First player to hit the target wins
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={3}
                      disabled={!winningCountEnabled}
                      value={winningCountInput}
                      onChange={(e) => setWinningCountInput(sanitizeDigitsOnly(e.target.value, 3))}
                      aria-label="Target winning count"
                      className="no-spinner tabular-nums-club h-7 w-14 rounded-lg border border-[var(--border-default)] bg-[var(--bg-input)] text-center text-xs font-bold text-[var(--text-primary)] outline-none focus:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45"
                    />
                    <button
                      type="button"
                      role="switch"
                      aria-checked={winningCountEnabled}
                      aria-label="Enable winning count game"
                      onClick={() => setWinningCountEnabled((v) => !v)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition cursor-pointer ${
                        winningCountEnabled ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                          winningCountEnabled ? 'translate-x-[18px]' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Custom rebuy */}
                <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div>
                    <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                      Custom rebuy
                    </div>
                    <div className="text-[11.5px] text-[var(--text-muted)]">
                      {customRebuy ? 'Players enter stack amount on rebuy' : 'Auto stack on rebuy'}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={customRebuy}
                    aria-label="Enable custom rebuy"
                    onClick={() => setCustomRebuy((v) => !v)}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition cursor-pointer ${
                      customRebuy ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                        customRebuy ? 'translate-x-[18px]' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                {/* Blind levels */}
                <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div>
                    <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                      {blindLevels.length} Blind Level{blindLevels.length > 1 ? 's' : ''}
                    </div>
                    <div className="tabular-nums-club text-[11.5px] text-[var(--text-muted)]">
                      Opening blinds {blindLevels[0]?.smallBlind ?? 10}/{blindLevels[0]?.bigBlind ?? 20}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenBlindLevels}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Configure
                  </button>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-text)]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!isConnected || submitting}
            className="btn-primary h-11 w-full rounded-xl text-sm font-bold tracking-[0.01em] transition disabled:opacity-45 cursor-pointer"
          >
            {!isConnected
              ? 'Connecting to card room...'
              : mode === 'create'
                ? 'Open Private Table'
                : 'Enter Card Room'}
          </button>
        </form>
      </div>
    </div>
  );
}
