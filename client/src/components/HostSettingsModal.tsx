import { useEffect, useState } from 'react';
import { Bot, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  INPUT_LIMITS,
  parseStrictInt,
  sanitizeDigitsOnly,
  type ClientTableState,
  type MessagePacksResponse,
  type TableSettings,
} from '@pokerosan/shared';

function formatPackLabel(pack: string): string {
  return pack
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

interface HostSettingsModalProps {
  open: boolean;
  tableState: ClientTableState;
  onClose: () => void;
  onOpenBlindLevels: () => void;
  onTogglePause: () => void;
  onRestartGame: () => void;
  onUpdateSettings: (settings: Partial<TableSettings>) => void;
  onGrantChips: (playerId: string, amount: number) => void;
  onKickPlayer: (playerId: string) => void;
  onAddBot: () => void;
}

export function HostSettingsModal({
  open,
  tableState,
  onClose,
  onOpenBlindLevels,
  onTogglePause,
  onRestartGame,
  onUpdateSettings,
  onGrantChips,
  onKickPlayer,
  onAddBot,
}: HostSettingsModalProps) {
  const [timerInput, setTimerInput] = useState(String(tableState.settings.turnTimerSeconds));
  const [customRebuy, setCustomRebuy] = useState(Boolean(tableState.settings.customRebuy));
  const [crowdPack, setCrowdPack] = useState(tableState.settings.crowdPack ?? 'standard');
  const [botChatPack, setBotChatPack] = useState(tableState.settings.botChatPack ?? 'standard');
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [availablePacks, setAvailablePacks] = useState<MessagePacksResponse>({
    crowd: [tableState.settings.crowdPack ?? 'standard'],
    botChat: [tableState.settings.botChatPack ?? 'standard'],
  });

  useEffect(() => {
    if (open) {
      const currentCrowd = tableState.settings.crowdPack ?? 'standard';
      const currentBot = tableState.settings.botChatPack ?? 'standard';
      setTimerInput(String(tableState.settings.turnTimerSeconds));
      setCustomRebuy(Boolean(tableState.settings.customRebuy));
      setCrowdPack(currentCrowd);
      setBotChatPack(currentBot);
      setSettingsError(null);

      fetch('/api/message-packs')
        .then((r) => r.json())
        .then((data: Partial<MessagePacksResponse>) => {
          const crowd =
            Array.isArray(data.crowd) && data.crowd.length > 0 ? data.crowd : ['standard'];
          const botChat =
            Array.isArray(data.botChat) && data.botChat.length > 0 ? data.botChat : ['standard'];
          setAvailablePacks({ crowd, botChat });
          if (!crowd.includes(currentCrowd)) setCrowdPack(crowd[0]);
          if (!botChat.includes(currentBot)) setBotChatPack(botChat[0]);
        })
        .catch(() => {});
    }
  }, [
    open,
    tableState.settings.turnTimerSeconds,
    tableState.settings.customRebuy,
    tableState.settings.crowdPack,
    tableState.settings.botChatPack,
  ]);

  if (!open) return null;

  const seated = tableState.seats.filter((s) => s !== null);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-popover)]"
      >
        <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <h2 className="text-base font-bold text-[var(--text-primary)]">Host Table Controls</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5">
          <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Status:{' '}
              <strong className="font-bold text-[var(--text-primary)]">
                {tableState.isPaused ? 'Paused' : 'In Play'}
              </strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onTogglePause}
                className="btn-primary rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                {tableState.isPaused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onRestartGame();
                  onClose();
                }}
                title="Restart game with fresh stacks, initial blinds, and reset win/rebuy counters"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restart
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                Blind Schedule ({tableState.settings.blindLevels.length} levels)
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenBlindLevels();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Configure
              </button>
            </div>

            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              Turn Timer (s, 0=Off)
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={3}
                value={timerInput}
                onChange={(e) => {
                  setTimerInput(sanitizeDigitsOnly(e.target.value, 3));
                  setSettingsError(null);
                }}
                className="no-spinner tabular-nums-club mt-1 h-9 w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 text-sm font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
            </label>

            <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">Custom rebuy</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {customRebuy ? 'Players enter stack' : 'Auto stack'}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={customRebuy}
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

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                Crowd Messages
                <select
                  value={crowdPack}
                  onChange={(e) => setCrowdPack(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 text-sm font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent)] cursor-pointer"
                >
                  {availablePacks.crowd.map((pack) => (
                    <option key={pack} value={pack}>
                      {formatPackLabel(pack)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                Bot Messages
                <select
                  value={botChatPack}
                  onChange={(e) => setBotChatPack(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 text-sm font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent)] cursor-pointer"
                >
                  {availablePacks.botChat.map((pack) => (
                    <option key={pack} value={pack}>
                      {formatPackLabel(pack)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {settingsError && (
              <p className="text-xs font-medium text-[var(--danger-text)]">{settingsError}</p>
            )}

            <button
              type="button"
              onClick={() => {
                const parsedTimer = parseStrictInt(
                  timerInput,
                  INPUT_LIMITS.MIN_TURN_TIMER_SECONDS,
                  INPUT_LIMITS.MAX_TURN_TIMER_SECONDS
                );
                if (parsedTimer === null) {
                  setSettingsError(
                    `Turn timer must be a whole number between ${INPUT_LIMITS.MIN_TURN_TIMER_SECONDS} and ${INPUT_LIMITS.MAX_TURN_TIMER_SECONDS} seconds.`
                  );
                  return;
                }
                onUpdateSettings({
                  turnTimerSeconds: parsedTimer,
                  crowdPack,
                  botChatPack,
                  customRebuy,
                });
                onClose();
              }}
              className="btn-primary w-full rounded-lg py-2 text-xs font-bold cursor-pointer"
            >
              Save Settings
            </button>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                Seated Guests ({seated.length}/10)
              </span>
              {seated.length < 10 && (
                <button
                  type="button"
                  onClick={onAddBot}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                >
                  <Bot className="h-3.5 w-3.5" />
                  + Add Bot
                </button>
              )}
            </div>
            <div className="max-h-44 overflow-y-auto space-y-1.5">
              {seated.map((s) => (
                <div
                  key={s.playerId}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="truncate font-semibold text-[var(--text-primary)]">
                      {s.name}
                    </span>
                    {s.isBot && (
                      <span className="rounded border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] px-1 text-[9px] font-bold uppercase text-[var(--text-muted)]">
                        Bot
                      </span>
                    )}
                    <span className="tabular-nums-club ml-1 font-bold text-[var(--text-secondary)]">
                      {s.stack.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onGrantChips(s.playerId, tableState.settings.startingStack)}
                      className="rounded-md bg-[var(--accent)] px-2 py-1 text-[11px] font-bold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
                    >
                      +{tableState.settings.startingStack}
                    </button>
                    {!s.isHost && (
                      <button
                        type="button"
                        onClick={() => onKickPlayer(s.playerId)}
                        className="rounded-md bg-[var(--danger)] px-2 py-1 text-[11px] font-bold text-white hover:bg-[var(--danger-hover)] cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
