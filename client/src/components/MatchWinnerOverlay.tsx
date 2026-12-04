import { useEffect, useState } from 'react';
import { Crown, RotateCcw, Trophy } from 'lucide-react';
import type { MatchWinner } from '@pokerosan/shared';
import { AvatarBadge } from './AvatarBadge';

interface MatchWinnerOverlayProps {
  matchWinners: MatchWinner[];
  durationMs?: number;
  canRestart?: boolean;
  onDismiss: () => void;
  onRestart?: () => void;
}

export function MatchWinnerOverlay({
  matchWinners,
  durationMs = 5000,
  canRestart = false,
  onDismiss,
  onRestart,
}: MatchWinnerOverlayProps) {
  const isElimination = matchWinners[0]?.reason === 'elimination';
  const [remainingMs, setRemainingMs] = useState(durationMs);

  useEffect(() => {
    if (isElimination) return;

    const start = Date.now();
    setRemainingMs(durationMs);

    const interval = setInterval(() => {
      const rem = Math.max(0, durationMs - (Date.now() - start));
      setRemainingMs(rem);
    }, 50);

    const timer = setTimeout(() => {
      onDismiss();
    }, durationMs);

    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, [durationMs, isElimination, onDismiss]);

  if (matchWinners.length === 0) return null;

  const targetWins = matchWinners[0].targetWins;
  const pct = Math.max(0, Math.min(100, (remainingMs / durationMs) * 100));
  const secondsLeft = Math.max(1, Math.ceil(remainingMs / 1000));

  return (
    <div
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[var(--gold-border)] bg-[var(--bg-surface)] p-6 sm:p-8 text-center shadow-[var(--shadow-popover)] cursor-default"
      >
        {/* Champion Crest */}
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-text)]">
          <Trophy className="h-7 w-7" />
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--gold-border)] bg-[var(--gold-soft)] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[var(--gold-text)]">
          <Crown className="h-3.5 w-3.5" />
          {isElimination
            ? 'Last Player Standing'
            : matchWinners.length > 1
              ? 'Table Co-Champions'
              : 'Table Champion'}
        </div>

        <h2 className="mt-2 text-3xl sm:text-4xl font-black tracking-tight text-[var(--text-primary)]">
          {matchWinners.length > 1 ? 'WINNERS!' : 'WINNER!'}
        </h2>

        {/* Highlighted Winner Card(s) */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {matchWinners.map((w) => (
            <div
              key={w.playerId}
              className="flex flex-col items-center gap-2 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] px-6 py-4"
            >
              <AvatarBadge avatarId={w.avatarId} size="lg" />
              <div className="text-xl font-extrabold text-[var(--text-primary)]">{w.name}</div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {isElimination && typeof w.stack === 'number' && (
                  <span className="tabular-nums-club inline-flex items-center gap-1 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-extrabold text-[var(--accent-text)]">
                    {w.stack.toLocaleString()} Chips
                  </span>
                )}
                <span className="tabular-nums-club inline-flex items-center gap-1 rounded-full border border-[var(--gold-border)] bg-[var(--gold-soft)] px-3 py-1 text-xs font-extrabold text-[var(--gold-text)]">
                  🏆 {isElimination ? `${w.wins} Win${w.wins === 1 ? '' : 's'}` : `${w.wins} / ${w.targetWins} Wins`}
                </span>
                {w.rebuys > 0 && (
                  <span className="tabular-nums-club inline-flex items-center gap-1 rounded-full border border-[var(--danger-border)] bg-[var(--danger-soft)] px-2.5 py-1 text-xs font-bold text-[var(--danger-text)]">
                    ↻ {w.rebuys} Rebuy{w.rebuys > 1 ? 's' : ''}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        <p className="mt-4 text-xs font-medium text-[var(--text-secondary)]">
          {isElimination
            ? 'All opponents eliminated!'
            : `First to ${targetWins} wins! Game continues in ${secondsLeft}s…`}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          {isElimination && canRestart && onRestart ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onDismiss();
                  onRestart();
                }}
                className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Play Again
              </button>
              <button
                type="button"
                onClick={onDismiss}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
              >
                Close
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onDismiss}
                className="btn-primary rounded-xl px-5 py-2 text-xs font-bold transition cursor-pointer"
              >
                {isElimination ? 'Close' : 'Continue Playing'}
              </button>
              {canRestart && onRestart && (
                <button
                  type="button"
                  onClick={() => {
                    onDismiss();
                    onRestart();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restart
                </button>
              )}
            </>
          )}
        </div>

        {/* Countdown Bar (only for winning-count mode where play continues automatically) */}
        {!isElimination && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-[var(--bg-surface-subtle)]">
            <div
              className="h-full bg-[var(--accent)] transition-all duration-75"
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
