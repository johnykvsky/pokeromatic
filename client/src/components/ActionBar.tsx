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
} from '@pokerosan/shared';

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

  const BAR_CLASS = 'flex min-h-[76px] sm:h-[88px] w-full flex-col items-center justify-center';

  if (!mySeat) {
    return (
      <div className={`${BAR_CLASS} text-sm text-[var(--text-secondary)]`}>
        <div>
          Select any open{' '}
          <span className="mx-1 font-bold text-[var(--accent-text)]">+ Take Seat</span> plaque
          around the table.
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
              className="flex items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-5 py-2 text-sm font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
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
              <label className="flex items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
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
                  className="no-spinner tabular-nums-club w-24 sm:w-28 rounded-md border border-[var(--border-default)] bg-[var(--bg-input)] px-2 py-1 text-right text-sm font-extrabold text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </label>
              <button
                type="submit"
                disabled={parsedPreview === null}
                className="btn-primary rounded-xl px-5 py-2 text-sm font-bold transition disabled:opacity-45 cursor-pointer"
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
              className="btn-primary rounded-xl px-6 py-2 text-sm font-bold transition cursor-pointer"
            >
              Out of chips — Rejoin with {defaultRebuyStack.toLocaleString()} chips (-2 🏆)
            </button>
          )}
        </div>
        {rebuyError && (
          <p className="text-[11px] font-semibold text-[var(--danger-text)]">{rebuyError}</p>
        )}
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
          className="btn-primary flex items-center gap-2 rounded-xl px-6 py-2 text-sm font-bold transition cursor-pointer"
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
        <div className="rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-1.5 text-xs font-medium text-[var(--text-secondary)] shadow-[var(--shadow-sm)]">
          Seated — you&apos;ll be dealt into the next hand.
        </div>
      </div>
    );
  }

  // State A: It's Your Turn (Solid opaque buttons — zero transparency)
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
      <div className={`${BAR_CLASS} gap-2`}>
        {validActions.canBetOrRaise && (
          <div className="flex w-full flex-wrap items-center justify-center gap-1.5">
            {validActions.presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={preset.disabled}
                onClick={() => setIntegerBet(preset.amount)}
                className={`tabular-nums-club h-7 rounded-lg border px-2.5 text-[11.5px] font-semibold transition ${
                  preset.disabled
                    ? 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] cursor-not-allowed'
                    : clampedBet === preset.amount
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-white cursor-pointer'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] cursor-pointer'
                }`}
              >
                {preset.label}
                {!preset.disabled && (
                  <span className="ml-1 text-[10.5px] font-bold opacity-80">
                    {preset.amount.toLocaleString()}
                  </span>
                )}
              </button>
            ))}

            <div className="flex w-full sm:w-auto h-[30px] items-center gap-2.5 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5">
              <input
                type="range"
                min={validActions.minBetTo}
                max={validActions.maxBetTo}
                step={1}
                value={clampedBet}
                onChange={(e) =>
                  setIntegerBet(Number.parseInt(e.target.value, 10) || validActions.minBetTo)
                }
                className="clean-slider flex-1 sm:w-40"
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
                className="no-spinner tabular-nums-club w-16 border-l border-[var(--border-subtle)] bg-transparent pl-2 text-right text-xs font-extrabold text-[var(--text-primary)] outline-none"
              />
            </div>
          </div>
        )}

        <div className="flex w-full sm:w-auto items-center justify-center gap-2.5">
          {validActions.canCheck && !confirmFreeFold ? (
            <button
              type="button"
              onClick={() => setConfirmFreeFold(true)}
              className="flex-1 sm:flex-none h-[38px] sm:min-w-[118px] rounded-[10px] bg-[var(--danger)] px-4 sm:px-5 text-[13px] font-bold text-white shadow-sm hover:bg-[var(--danger-hover)] transition cursor-pointer"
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
              className="flex-1 sm:flex-none h-[38px] sm:min-w-[118px] rounded-[10px] bg-[var(--danger)] px-4 sm:px-5 text-[13px] font-bold text-white shadow-sm hover:bg-[var(--danger-hover)] transition cursor-pointer"
            >
              {confirmFreeFold ? 'Confirm Fold?' : 'Fold'}
            </button>
          )}

          {validActions.canCheck ? (
            <button
              type="button"
              onClick={() => onAction({ type: 'CHECK' })}
              className="flex-1 sm:flex-none h-[38px] sm:min-w-[118px] rounded-[10px] bg-[var(--info)] px-4 sm:px-5 text-[13px] font-bold text-white shadow-sm hover:bg-[var(--info-hover)] transition cursor-pointer"
            >
              Check
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onAction({ type: 'CALL' })}
              className="flex-1 sm:flex-none tabular-nums-club h-[38px] sm:min-w-[118px] rounded-[10px] bg-[var(--info)] px-4 sm:px-5 text-[13px] font-bold text-white shadow-sm hover:bg-[var(--info-hover)] transition cursor-pointer"
            >
              Call {validActions.callAmount.toLocaleString()}
            </button>
          )}

          {validActions.canBetOrRaise && (
            <button
              type="button"
              onClick={() => onAction({ type: 'BET_OR_RAISE', amount: clampedBet })}
              className="btn-primary flex-1 sm:flex-none tabular-nums-club h-[38px] sm:min-w-[118px] rounded-[10px] px-4 sm:px-5 text-[13px] font-bold transition cursor-pointer"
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
      className={`tabular-nums-club flex items-center gap-2.5 rounded-xl border px-4 py-2 text-sm font-semibold transition cursor-pointer ${
        active
          ? 'border-[var(--accent)] bg-[var(--accent)] text-white shadow-sm'
          : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
      }`}
    >
      <span
        className={`flex h-4 w-4 items-center justify-center rounded border ${
          active
            ? 'border-white/70 bg-white text-[var(--accent)]'
            : 'border-[var(--border-strong)] bg-[var(--bg-input)]'
        }`}
      >
        {active && <Check className="h-3 w-3 stroke-[3]" />}
      </span>
      {label}
    </button>
  );
}
