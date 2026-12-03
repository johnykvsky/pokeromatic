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
} from '@pokeromatic/shared';
import { AvatarPicker } from './AvatarPicker';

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
    <div className="lounge-bg flex min-h-dvh items-center justify-center p-3 sm:p-4">
      <div className="relative w-full max-w-xl rounded-2xl border border-[#d4af63]/35 bg-gradient-to-b from-[#1b130e]/95 to-[#120c09]/95 p-4 sm:p-8 shadow-[0_28px_70px_rgba(0,0,0,0.85)]">
        {/* Subtle Gold Inner Corner Frame */}
        <div className="pointer-events-none absolute inset-2.5 rounded-xl border border-[#d4af63]/12" />

        <div className="relative mb-6 flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#e8c97e]/65 bg-gradient-to-br from-[#2a1d13] to-[#120b07] text-2xl text-[#e8c97e] shadow-lg">
            ♠
          </div>
          <div>
            <h1 className="font-serif-club text-2xl font-bold tracking-[0.12em] text-[#f3d999]">
              POKEROMATIC
            </h1>
            <p className="text-xs tracking-wide text-[#a89882]">
              Private Card Room • 10-Seat No-Limit Hold&apos;em • Live Voice
            </p>
          </div>
        </div>

        <div className="relative mb-5 grid grid-cols-2 rounded-xl border border-[#d4af63]/20 bg-[#100b08] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('create');
              setError(null);
            }}
            className={`rounded-lg py-2 text-xs font-bold tracking-wider uppercase transition cursor-pointer ${
              mode === 'create'
                ? 'btn-brass'
                : 'text-[#9c8c77] hover:text-[#f4ecdc]'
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
            className={`rounded-lg py-2 text-xs font-bold tracking-wider uppercase transition cursor-pointer ${
              mode === 'join'
                ? 'btn-brass'
                : 'text-[#9c8c77] hover:text-[#f4ecdc]'
            }`}
          >
            Join a Table
          </button>
        </div>

        <form onSubmit={handleSubmit} className="relative space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#cbb99d]">
              Guest Name
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={28}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sir Jan Kochanowski"
                className="w-full rounded-xl border border-[#d4af63]/25 bg-[#100b08] px-3.5 py-2.5 text-sm text-[#f4ecdc] placeholder-[#6c5e4e] outline-none focus:border-[#e8c97e]"
              />
              <button
                type="button"
                title="Randomize name & emblem"
                onClick={() => {
                  setName(generateRandomName());
                  setAvatarId(pickRandomAvatarId());
                }}
                className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-[#d4af63]/25 bg-[#1a130e] text-[#e8c97e] hover:border-[#e8c97e] hover:bg-[#251b12] transition cursor-pointer"
              >
                <Dices className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#cbb99d]">
              Select Club Emblem
            </label>
            <AvatarPicker selectedId={avatarId} onSelect={setAvatarId} />
          </div>

          {mode === 'join' ? (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#cbb99d]">
                Invitation Code
              </label>
              <input
                type="text"
                maxLength={INPUT_LIMITS.MAX_ROOM_CODE_LENGTH}
                value={roomCode}
                onChange={(e) => setRoomCode(sanitizeRoomCode(e.target.value))}
                placeholder="e.g. K7M9P2"
                className="w-full rounded-xl border border-[#d4af63]/25 bg-[#100b08] px-3.5 py-2.5 text-sm font-mono uppercase tracking-[0.25em] text-[#f3d999] placeholder-[#6c5e4e] outline-none focus:border-[#e8c97e]"
              />
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-[#d4af63]/20 bg-[#100b08]/80 p-3 sm:p-3.5">
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <label className="text-xs font-medium text-[#b5a38e]">
                  Starting Stack
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={8}
                    value={startingStackInput}
                    onChange={(e) => setStartingStackInput(sanitizeDigitsOnly(e.target.value, 8))}
                    className="no-spinner tabular-nums-club mt-1 w-full rounded-lg border border-[#d4af63]/20 bg-[#1a130e] px-2.5 py-1.5 text-sm font-semibold text-[#f3d999] outline-none focus:border-[#e8c97e]"
                  />
                </label>
                <label className="text-xs font-medium text-[#b5a38e]">
                  Turn Timer (s)
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={3}
                    value={turnTimerInput}
                    onChange={(e) => setTurnTimerInput(sanitizeDigitsOnly(e.target.value, 3))}
                    className="no-spinner tabular-nums-club mt-1 w-full rounded-lg border border-[#d4af63]/20 bg-[#1a130e] px-2.5 py-1.5 text-sm font-semibold text-[#f3d999] outline-none focus:border-[#e8c97e]"
                  />
                </label>
                <label className="text-xs font-medium text-[#b5a38e]">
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
                    className="mt-1 w-full rounded-lg border border-[#d4af63]/20 bg-[#1a130e] px-2.5 py-1.5 text-sm font-semibold text-[#f3d999] outline-none focus:border-[#e8c97e] cursor-pointer"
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <label className="text-xs font-medium text-[#b5a38e]">
                  Crowd Messages
                  <select
                    value={crowdPack}
                    onChange={(e) => setCrowdPack(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d4af63]/20 bg-[#1a130e] px-2.5 py-1.5 text-sm font-semibold text-[#f3d999] outline-none focus:border-[#e8c97e] cursor-pointer"
                  >
                    {availablePacks.crowd.map((pack) => (
                      <option key={pack} value={pack}>
                        {formatPackLabel(pack)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-medium text-[#b5a38e]">
                  Bot Messages
                  <select
                    value={botChatPack}
                    onChange={(e) => setBotChatPack(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d4af63]/20 bg-[#1a130e] px-2.5 py-1.5 text-sm font-semibold text-[#f3d999] outline-none focus:border-[#e8c97e] cursor-pointer"
                  >
                    {availablePacks.botChat.map((pack) => (
                      <option key={pack} value={pack}>
                        {formatPackLabel(pack)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#d4af63]/15 bg-[#19120d] px-3.5 py-2.5">
                <label className="flex items-center gap-2.5 text-xs font-semibold text-[#e6d7bd] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={winningCountEnabled}
                    onChange={(e) => setWinningCountEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-[#d4af63]/40 bg-[#100b08] accent-[#d4af63] cursor-pointer"
                  />
                  <span>Winning count game</span>
                </label>
                <div
                  className={`flex items-center gap-1.5 transition ${
                    winningCountEnabled ? 'opacity-100' : 'opacity-45'
                  }`}
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={3}
                    disabled={!winningCountEnabled}
                    value={winningCountInput}
                    onChange={(e) => setWinningCountInput(sanitizeDigitsOnly(e.target.value, 3))}
                    aria-label="Target winning count"
                    className="no-spinner tabular-nums-club w-20 rounded-lg border border-[#d4af63]/25 bg-[#1a130e] px-2.5 py-1 text-center text-sm font-bold text-[#f3d999] outline-none focus:border-[#e8c97e] disabled:cursor-not-allowed"
                  />
                  <span className="text-xs font-medium text-[#a89882]">wins</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#d4af63]/15 bg-[#19120d] px-3.5 py-2.5">
                <label className="flex items-center gap-2.5 text-xs font-semibold text-[#e6d7bd] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={customRebuy}
                    onChange={(e) => setCustomRebuy(e.target.checked)}
                    className="h-4 w-4 rounded border-[#d4af63]/40 bg-[#100b08] accent-[#d4af63] cursor-pointer"
                  />
                  <span>Custom rebuy</span>
                </label>
                <span className="text-[11px] text-[#a89882]">
                  {customRebuy ? 'Players enter stack' : 'Auto stack'}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-[#d4af63]/15 bg-[#19120d] px-3.5 py-2.5">
                <div className="text-xs text-[#d6c7ae]">
                  <span className="font-bold text-[#f4ecdc]">
                    {blindLevels.length} Blind Level{blindLevels.length > 1 ? 's' : ''}
                  </span>
                  <span className="tabular-nums-club ml-2 text-[#a89882]">
                    Opening: {blindLevels[0]?.smallBlind ?? 10}/{blindLevels[0]?.bigBlind ?? 20}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenBlindLevels}
                  className="flex items-center gap-1.5 rounded-lg border border-[#d4af63]/35 bg-[#251b12] px-3 py-1.5 text-xs font-semibold text-[#e8c97e] hover:border-[#e8c97e] hover:bg-[#312317] transition cursor-pointer"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Configure
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-[#9e1c2b]/60 bg-[#3a1018]/80 px-3 py-2 text-xs text-[#f7c8ce]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!isConnected || submitting}
            className="btn-brass w-full rounded-xl py-3 text-sm font-extrabold tracking-wider uppercase transition disabled:opacity-45 cursor-pointer"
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
