import { useEffect, useState } from 'react';
import { Check, Eye } from 'lucide-react';
import {
  getRebuyAmount,
  INPUT_LIMITS,
  parseStrictInt,
  sanitizeDigitsOnly,
  type ClientTableState,
  type PlayerActionPayload,
  type PreAction,
} from '@pokeromatic/shared';

interface ActionBarProps {
  tableState: ClientTableState;
  onAction: (action: PlayerActionPayload) => void;
  onSetPreAction: (preAction: PreAction | null) => void;
  onRebuy: (customAmount?: number) => void;
  onShowCards: () => void;
}

export function ActionBar({
  tableState,
  onAction,
  onSetPreAction,
  onRebuy,
  onShowCards,
}: ActionBarProps) {
  const {
    mySeatIndex,
    activeSeatIndex,
    validActions,
    seats,
    street,
    currentBet,
    myPreAction,
    canShowCards,
    settings,
  } = tableState;

  const mySeat = mySeatIndex !== null ? seats[mySeatIndex] : null;
  const isMyTurn = mySeatIndex !== null && activeSeatIndex === mySeatIndex && validActions !== null;
  const isBusted = Boolean(mySeat && mySeat.stack === 0 && mySeat.status === 'BUSTED');
  const defaultRebuyStack = getRebuyAmount(settings);

  const [betAmount, setBetAmount] = useState<number>(0);
  const [betInput, setBetInput] = useState<string>('0');
  const [confirmFreeFold, setConfirmFreeFold] = useState(false);
  const [customRebuyInput, setCustomRebuyInput] = useState<string>(() => String(defaultRebuyStack));
  const [rebuyError, setRebuyError] = useState<string | null>(null);

  useEffect(() => {
    if (validActions) {
      setBetAmount(validActions.minBetTo);
      setBetInput(String(validActions.minBetTo));
    }
    setConfirmFreeFold(false);
  }, [validActions?.minBetTo, validActions?.maxBetTo, isMyTurn]);

  useEffect(() => {
    if (isBusted) {
      setCustomRebuyInput(String(defaultRebuyStack));
      setRebuyError(null);
    }
  }, [isBusted, defaultRebuyStack]);

  const BAR_CLASS = 'flex min-h-[76px] sm:h-[104px] w-full flex-col items-center justify-center';

  if (!mySeat) {
    return (
      <div className={`${BAR_CLASS} text-sm text-[#a89882]`}>
        <div>
          Select any open{' '}
          <span className="mx-1 font-semibold text-[#e8c97e]">+ Take Seat</span> plaque around the
          table.
        </div>
      </div>
    );
  }

  // State C: Busted (optionally alongside Show Cards during showdown)
  if (isBusted) {
    const handleCustomRebuySubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const parsed = parseStrictInt(
        customRebuyInput,
        INPUT_LIMITS.MIN_REBUY_STACK,
        INPUT_LIMITS.MAX_REBUY_STACK
      );
      if (parsed === null) {
        setRebuyError(
          `Enter a whole number between ${INPUT_LIMITS.MIN_REBUY_STACK} and ${INPUT_LIMITS.MAX_REBUY_STACK.toLocaleString()}.`
        );
        return;
      }
      setRebuyError(null);
      onRebuy(parsed);
    };

    const parsedPreview = parseStrictInt(
      customRebuyInput,
      INPUT_LIMITS.MIN_REBUY_STACK,
      INPUT_LIMITS.MAX_REBUY_STACK
    );

    return (
      <div className={`${BAR_CLASS} gap-1.5`}>
        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          {canShowCards && (
            <button
              type="button"
              onClick={onShowCards}
              className="flex items-center gap-2 rounded-xl border border-[#d4af63]/50 bg-[#251b12] px-5 py-2.5 text-sm font-bold text-[#f3d999] hover:border-[#e8c97e] hover:bg-[#332416] transition cursor-pointer"
            >
              <Eye className="h-4 w-4" />
              Show Cards
            </button>
          )}
          {settings.customRebuy ? (
            <form
              onSubmit={handleCustomRebuySubmit}
              className="flex flex-wrap items-center justify-center gap-2"
            >
              <label className="flex items-center gap-2 rounded-xl border border-[#d4af63]/30 bg-[#18110c] px-3 py-1.5 text-xs font-semibold text-[#cbb99d]">
                <span>Stack</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={8}
                  value={customRebuyInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const cleaned = sanitizeDigitsOnly(raw, 8);
                    setCustomRebuyInput(cleaned);
                    if (raw !== cleaned) {
                      setRebuyError('Numbers only.');
                    } else {
                      setRebuyError(null);
                    }
                  }}
                  aria-label="Custom rebuy stack"
                  className="no-spinner tabular-nums-club w-24 sm:w-28 rounded-md border border-[#d4af63]/30 bg-[#231912] px-2 py-1 text-right text-sm font-extrabold text-[#f3d999] outline-none focus:border-[#e8c97e]"
                />
              </label>
              <button
                type="submit"
                disabled={parsedPreview === null}
                className="btn-brass rounded-xl px-5 py-2.5 text-sm font-extrabold tracking-wide transition disabled:opacity-45 cursor-pointer"
              >
                {parsedPreview !== null
                  ? `Rejoin with ${parsedPreview.toLocaleString()} chips (-2 🏆)`
                  : 'Rejoin (-2 🏆)'}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => onRebuy()}
              className="btn-brass rounded-xl px-6 py-2.5 text-sm font-extrabold tracking-wide transition cursor-pointer"
            >
              Out of chips — Rejoin with {defaultRebuyStack.toLocaleString()} chips (-2 🏆)
            </button>
          )}
        </div>
        {rebuyError && <p className="text-[11px] font-medium text-[#f7c8ce]">{rebuyError}</p>}
      </div>
    );
  }

  // State E: Hand finished (SHOWDOWN) and local player's cards are still hidden -> offer Show Cards
  if (street === 'SHOWDOWN' && canShowCards) {
    return (
      <div className={BAR_CLASS}>
        <button
          type="button"
          onClick={onShowCards}
          className="btn-brass flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-extrabold tracking-wide transition cursor-pointer"
        >
          <Eye className="h-4 w-4" />
          Show Cards
        </button>
      </div>
    );
  }

  // State D: Waiting for Next Hand
  if (!mySeat.hasCards && mySeat.stack > 0 && street !== 'WAITING') {
    return (
      <div className={BAR_CLASS}>
        <div className="rounded-full border border-[#d4af63]/25 bg-[#1a130e]/90 px-5 py-1.5 text-xs tracking-wide text-[#d6c7ae]">
          Seated — you&apos;ll be dealt into the next hand.
        </div>
      </div>
    );
  }

  // State A: It's Your Turn
  if (isMyTurn && validActions) {
    const clampedBet = Math.max(
      validActions.minBetTo,
      Math.min(validActions.maxBetTo, Math.trunc(betAmount || validActions.minBetTo))
    );

    const setIntegerBet = (next: number) => {
      const clamped = Math.max(
        validActions.minBetTo,
        Math.min(validActions.maxBetTo, Math.trunc(next))
      );
      setBetAmount(clamped);
      setBetInput(String(clamped));
    };

    return (
      <div className={`${BAR_CLASS} gap-1.5 sm:gap-2`}>
        {validActions.canBetOrRaise && (
          <div className="flex w-full flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {validActions.presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={preset.disabled}
                onClick={() => setIntegerBet(preset.amount)}
                className={`tabular-nums-club rounded-lg border px-2 py-1 sm:px-3 text-[11px] sm:text-xs font-bold transition ${
                  preset.disabled
                    ? 'border-[#d4af63]/10 bg-[#140f0c]/60 text-[#5c5043] cursor-not-allowed'
                    : clampedBet === preset.amount
                      ? 'border-[#e8c97e] bg-[#332412] text-[#f5dc99] shadow-sm cursor-pointer'
                      : 'border-[#d4af63]/25 bg-[#1b140f] text-[#dfd1b8] hover:border-[#d4af63]/55 hover:bg-[#251b14] cursor-pointer'
                }`}
              >
                {preset.label}
                {!preset.disabled && (
                  <span className="ml-1 sm:ml-1.5 text-[10px] sm:text-[11px] font-semibold opacity-75">
                    {preset.amount.toLocaleString()}
                  </span>
                )}
              </button>
            ))}

            <div className="flex w-full sm:w-auto items-center gap-2 sm:gap-2.5 rounded-lg border border-[#d4af63]/25 bg-[#16100c] px-2.5 sm:px-3 py-1">
              <input
                type="range"
                min={validActions.minBetTo}
                max={validActions.maxBetTo}
                step={1}
                value={clampedBet}
                onChange={(e) => setIntegerBet(Number.parseInt(e.target.value, 10) || validActions.minBetTo)}
                className="brass-slider flex-1 sm:w-44"
              />
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={10}
                value={betInput}
                onChange={(e) => {
                  const digits = sanitizeDigitsOnly(e.target.value, 10);
                  setBetInput(digits);
                  if (digits !== '') {
                    setBetAmount(Number.parseInt(digits, 10));
                  }
                }}
                onBlur={() => setIntegerBet(betAmount)}
                className="no-spinner tabular-nums-club w-16 sm:w-20 rounded-md border border-[#d4af63]/30 bg-[#211811] px-2 py-0.5 text-right text-xs font-extrabold text-[#f3d999] outline-none focus:border-[#e8c97e]"
              />
            </div>
          </div>
        )}

        <div className="flex w-full sm:w-auto items-center justify-center gap-2 sm:gap-3">
          {validActions.canCheck && !confirmFreeFold ? (
            <button
              type="button"
              onClick={() => setConfirmFreeFold(true)}
              className="flex-1 sm:flex-none rounded-xl border border-[#8f2433]/50 bg-[#3a1219] px-3 sm:px-6 py-2.5 sm:py-2 text-xs sm:text-sm font-bold tracking-wide text-[#e5a8b0] hover:bg-[#4e1822] transition cursor-pointer"
            >
              Fold
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setConfirmFreeFold(false);
                onAction({ type: 'FOLD' });
              }}
              className="flex-1 sm:flex-none rounded-xl border border-[#b53042]/60 bg-gradient-to-b from-[#7d1b29] to-[#59111c] px-3 sm:px-6 py-2.5 sm:py-2 text-xs sm:text-sm font-bold tracking-wide text-[#fdf2f4] shadow-lg hover:from-[#922031] hover:to-[#691522] transition cursor-pointer"
            >
              {confirmFreeFold ? 'Confirm Fold?' : 'Fold'}
            </button>
          )}

          {validActions.canCheck ? (
            <button
              type="button"
              onClick={() => onAction({ type: 'CHECK' })}
              className="flex-1 sm:flex-none rounded-xl border border-[#2f855a]/60 bg-gradient-to-b from-[#176144] to-[#0f4530] px-3 sm:px-7 py-2.5 sm:py-2 text-xs sm:text-sm font-bold tracking-wide text-[#ecfdf5] shadow-lg hover:from-[#1d7553] hover:to-[#13563c] transition cursor-pointer"
            >
              Check
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onAction({ type: 'CALL' })}
              className="flex-1 sm:flex-none tabular-nums-club rounded-xl border border-[#3d6ba1]/60 bg-gradient-to-b from-[#1f426b] to-[#142c4a] px-3 sm:px-7 py-2.5 sm:py-2 text-xs sm:text-sm font-bold tracking-wide text-[#eff6ff] shadow-lg hover:from-[#265182] hover:to-[#19375c] transition cursor-pointer"
            >
              Call {validActions.callAmount.toLocaleString()}
            </button>
          )}

          {validActions.canBetOrRaise && (
            <button
              type="button"
              onClick={() => onAction({ type: 'BET_OR_RAISE', amount: clampedBet })}
              className="btn-brass flex-1 sm:flex-none tabular-nums-club rounded-xl px-3 sm:px-7 py-2.5 sm:py-2 text-xs sm:text-sm font-extrabold tracking-wide transition cursor-pointer"
            >
              {validActions.isRaise ? 'Raise' : 'Bet'} {clampedBet.toLocaleString()}
            </button>
          )}
        </div>
      </div>
    );
  }

  // State B: Waiting for Others (Pre-Actions)
  const isBettingStreet =
    street === 'PREFLOP' || street === 'FLOP' || street === 'TURN' || street === 'RIVER';

  if (isBettingStreet && mySeat.status === 'ACTIVE') {
    const toCall = Math.min(Math.max(0, currentBet - mySeat.currentBet), mySeat.stack);
    const toggle = (next: PreAction) => {
      if (myPreAction?.type === next.type) {
        onSetPreAction(null);
      } else {
        onSetPreAction(next);
      }
    };

    return (
      <div className={BAR_CLASS}>
        <div className="flex items-center justify-center gap-3">
          {toCall === 0 ? (
            <>
              <PreActionButton
                label="Check / Fold"
                active={myPreAction?.type === 'CHECK_FOLD'}
                onClick={() => toggle({ type: 'CHECK_FOLD' })}
              />
              <PreActionButton
                label="Check"
                active={myPreAction?.type === 'CHECK'}
                onClick={() => toggle({ type: 'CHECK' })}
              />
            </>
          ) : (
            <>
              <PreActionButton
                label="Fold"
                active={myPreAction?.type === 'FOLD'}
                onClick={() => toggle({ type: 'FOLD' })}
              />
              <PreActionButton
                label={`Call ${toCall.toLocaleString()}`}
                active={myPreAction?.type === 'CALL'}
                onClick={() => toggle({ type: 'CALL', callAmount: toCall })}
              />
            </>
          )}
        </div>
      </div>
    );
  }

  return <div className={BAR_CLASS} />;
}

function PreActionButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`tabular-nums-club flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
        active
          ? 'border-[#e8c97e] bg-[#2e2010] text-[#f5dc99] shadow-md'
          : 'border-[#d4af63]/25 bg-[#18120e] text-[#cfc0a7] hover:border-[#d4af63]/50 hover:bg-[#221912]'
      }`}
    >
      <span
        className={`flex h-4 w-4 items-center justify-center rounded border ${
          active
            ? 'border-[#e8c97e] bg-[#d4af63] text-[#181009]'
            : 'border-[#7c6a53] bg-[#100c09]'
        }`}
      >
        {active && <Check className="h-3 w-3 stroke-[3]" />}
      </span>
      {label}
    </button>
  );
}
