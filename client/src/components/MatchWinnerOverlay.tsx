import { useEffect, useState } from 'react';
import { Crown, RotateCcw, Trophy } from 'lucide-react';
import type { MatchWinner } from '@pokeromatic/shared';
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
  const [remainingMs, setRemainingMs] = useState(durationMs);

  useEffect(() => {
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
  }, [durationMs, onDismiss]);

  if (matchWinners.length === 0) return null;

  const targetWins = matchWinners[0].targetWins;
  const pct = Math.max(0, Math.min(100, (remainingMs / durationMs) * 100));
  const secondsLeft = Math.max(1, Math.ceil(remainingMs / 1000));

  return (
    <div
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm cursor-pointer"
    >
      {/* Radial Golden Spotlight */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(232,201,126,0.22)_0%,transparent_58%)]" />

      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-[#e8c97e]/85 bg-gradient-to-b from-[#2c1e0e] via-[#1a110a] to-[#110b07] p-6 sm:p-8 text-center shadow-[0_0_90px_rgba(232,201,126,0.35),0_28px_70px_rgba(0,0,0,0.9)] cursor-default"
      >
        {/* Inner Engraved Brass Frame */}
        <div className="pointer-events-none absolute inset-2.5 rounded-2xl border border-[#e8c97e]/25" />

        {/* Champion Crest */}
        <div className="relative mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#f3d999] bg-gradient-to-br from-[#523915] via-[#2c1e0c] to-[#160e07] shadow-[0_0_32px_rgba(243,217,153,0.45)]">
          <Trophy className="h-8 w-8 text-[#f7df9c]" />
        </div>

        <div className="relative inline-flex items-center gap-1.5 rounded-full border border-[#e8c97e]/45 bg-[#2d200f]/90 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.26em] text-[#f3d999]">
          <Crown className="h-3.5 w-3.5 text-[#f7df9c]" />
          {matchWinners.length > 1 ? 'Table Co-Champions' : 'Table Champion'}
        </div>

        <h2 className="relative mt-2 font-serif-club text-4xl sm:text-5xl font-black tracking-[0.18em] text-transparent bg-clip-text bg-gradient-to-b from-[#fff5d6] via-[#f0d07a] to-[#b88930] drop-shadow-[0_4px_14px_rgba(212,175,99,0.45)]">
          {matchWinners.length > 1 ? 'WINNERS!' : 'WINNER!'}
        </h2>

        {/* Highlighted Winner Card(s) */}
        <div className="relative mt-5 flex flex-wrap items-center justify-center gap-4">
          {matchWinners.map((w) => (
            <div
              key={w.playerId}
              className="flex flex-col items-center gap-2 rounded-2xl border border-[#f3d999]/60 bg-gradient-to-b from-[#342411]/95 to-[#1c130a]/95 px-6 py-4 shadow-[0_0_28px_rgba(232,201,126,0.22)]"
            >
              <AvatarBadge avatarId={w.avatarId} size="lg" />
              <div className="font-serif-club text-xl sm:text-2xl font-bold text-[#fff8e6]">
                {w.name}
              </div>
              <div className="flex items-center gap-2">
                <span className="tabular-nums-club inline-flex items-center gap-1 rounded-full border border-[#f3d999]/60 bg-[#3f2c12] px-3 py-1 text-sm font-extrabold text-[#fff2c6] shadow">
                  🏆 {w.wins} / {w.targetWins} Wins
                </span>
                {w.rebuys > 0 && (
                  <span className="tabular-nums-club inline-flex items-center gap-1 rounded-full border border-[#b45309]/55 bg-[#3b1a14] px-2.5 py-1 text-xs font-extrabold text-[#f5b49b]">
                    ↻ {w.rebuys} Rebuy{w.rebuys > 1 ? 's' : ''}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        <p className="relative mt-4 text-xs font-medium tracking-wide text-[#cbb99d]">
          First to {targetWins} wins! Game continues in {secondsLeft}s…
        </p>

        <div className="relative mt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onDismiss}
            className="btn-brass rounded-xl px-5 py-2 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer"
          >
            Continue Playing
          </button>
          {canRestart && onRestart && (
            <button
              type="button"
              onClick={onRestart}
              className="flex items-center gap-1.5 rounded-xl border border-[#d4af63]/45 bg-[#231810] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-[#f3d999] hover:border-[#e8c97e] hover:bg-[#312216] transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#e8c97e]" />
              Restart
            </button>
          )}
        </div>

        {/* Smooth 5-Second Countdown Bar */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-[#2a1e14]">
          <div
            className="h-full bg-gradient-to-r from-[#b88b35] to-[#f7df9c] transition-all duration-75"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
