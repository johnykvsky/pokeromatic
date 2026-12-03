import { useEffect, useState } from 'react';
import { Bot, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  INPUT_LIMITS,
  parseStrictInt,
  sanitizeDigitsOnly,
  type ClientTableState,
  type MessagePacksResponse,
  type TableSettings,
} from '@pokeromatic/shared';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#d4af63]/35 bg-gradient-to-b from-[#1d140f] to-[#120c09] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-[#d4af63]/20 pb-3">
          <h2 className="font-serif-club text-lg font-bold text-[#f3d999]">Host Table Controls</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#a89882] hover:bg-[#d4af63]/15 hover:text-[#f4ecdc] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-[#d4af63]/20 bg-[#100b08]/80 p-3">
            <span className="text-sm text-[#e6d7bd]">
              Table Status:{' '}
              <strong className="text-[#f3d999]">
                {tableState.isPaused ? 'Paused' : 'In Play'}
              </strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onTogglePause}
                className="btn-brass rounded-lg px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide cursor-pointer"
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
                className="flex items-center gap-1 rounded-lg border border-[#d4af63]/35 bg-[#251b12] px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-[#f3d999] hover:border-[#e8c97e] hover:bg-[#312317] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#e8c97e]" />
                Restart
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#d4af63]/20 bg-[#100b08]/80 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#cbb99d]">
                Blind Schedule ({tableState.settings.blindLevels.length} levels)
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenBlindLevels();
                }}
                className="flex items-center gap-1.5 rounded-lg border border-[#d4af63]/35 bg-[#251b12] px-2.5 py-1.5 text-xs font-semibold text-[#e8c97e] hover:border-[#e8c97e] cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Configure Blind Levels
              </button>
            </div>
            <label className="block text-xs text-[#cbb99d]">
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
                className="no-spinner tabular-nums-club mt-1 w-full rounded-lg border border-[#d4af63]/20 bg-[#1b140e] px-2.5 py-1.5 text-sm font-semibold text-[#f3d999] outline-none focus:border-[#e8c97e]"
              />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-[#d4af63]/15 bg-[#18110c] px-3 py-2 text-xs font-semibold text-[#e6d7bd] cursor-pointer select-none">
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={customRebuy}
                  onChange={(e) => setCustomRebuy(e.target.checked)}
                  className="h-4 w-4 rounded border-[#d4af63]/40 bg-[#100b08] accent-[#d4af63] cursor-pointer"
                />
                <span>Custom rebuy</span>
              </span>
              <span className="text-[11px] font-normal text-[#a89882]">
                {customRebuy ? 'Players enter stack' : 'Auto stack'}
              </span>
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block text-xs text-[#cbb99d]">
                Crowd Messages
                <select
                  value={crowdPack}
                  onChange={(e) => setCrowdPack(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d4af63]/20 bg-[#1b140e] px-2.5 py-1.5 text-sm font-semibold text-[#f3d999] outline-none focus:border-[#e8c97e] cursor-pointer"
                >
                  {availablePacks.crowd.map((pack) => (
                    <option key={pack} value={pack}>
                      {formatPackLabel(pack)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs text-[#cbb99d]">
                Bot Messages
                <select
                  value={botChatPack}
                  onChange={(e) => setBotChatPack(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d4af63]/20 bg-[#1b140e] px-2.5 py-1.5 text-sm font-semibold text-[#f3d999] outline-none focus:border-[#e8c97e] cursor-pointer"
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
              <p className="text-xs text-[#f7c8ce]">{settingsError}</p>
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
              className="w-full rounded-lg border border-[#2f855a]/50 bg-[#145238] py-1.5 text-xs font-bold text-[#e6faef] hover:bg-[#196646] cursor-pointer"
            >
              Save Settings
            </button>
          </div>

          <div className="rounded-xl border border-[#d4af63]/20 bg-[#100b08]/80 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#cbb99d]">
                Seated Guests ({seated.length}/10)
              </span>
              {seated.length < 10 && (
                <button
                  type="button"
                  onClick={onAddBot}
                  className="flex items-center gap-1 rounded-lg border border-[#d4af63]/35 bg-[#251b12] px-2.5 py-1 text-[11px] font-bold text-[#e8c97e] hover:border-[#e8c97e] cursor-pointer"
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
                  className="flex items-center justify-between rounded-lg border border-[#d4af63]/10 bg-[#18110c] px-2.5 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-[#f4ecdc]">{s.name}</span>
                    {s.isBot && (
                      <span className="rounded border border-[#d4af63]/30 bg-[#2a1f12] px-1 py-0.2 text-[9px] font-bold uppercase text-[#d4af63]">
                        Bot
                      </span>
                    )}
                    <span className="tabular-nums-club ml-1 text-[#ebd08b]">
                      {s.stack.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onGrantChips(s.playerId, tableState.settings.startingStack)}
                      className="rounded border border-[#2f855a]/45 bg-[#12422d] px-2 py-1 text-[11px] font-semibold text-[#c6f6d5] hover:bg-[#17543a] cursor-pointer"
                    >
                      +{tableState.settings.startingStack}
                    </button>
                    {!s.isHost && (
                      <button
                        type="button"
                        onClick={() => onKickPlayer(s.playerId)}
                        className="rounded border border-[#9e1c2b]/50 bg-[#4f141e] px-2 py-1 text-[11px] font-semibold text-[#f7c8ce] hover:bg-[#661a27] cursor-pointer"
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
