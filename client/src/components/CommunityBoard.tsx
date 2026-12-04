import { Play, RotateCcw, Trophy } from 'lucide-react';
import type { ClientTableState } from '@pokerosan/shared';
import { PlayingCard } from './PlayingCard';

interface CommunityBoardProps {
  tableState: ClientTableState;
  compact?: boolean;
  onStartGame: () => void;
  onRestartGame?: () => void;
}

export function CommunityBoard({
  tableState,
  compact = false,
  onStartGame,
  onRestartGame,
}: CommunityBoardProps) {
  const {
    street,
    handNumber,
    potTotal,
    pots,
    communityCards,
    winners,
    seats,
    myPlayerId,
    settings,
    cardBackTheme,
  } = tableState;

  const seatedCount = seats.filter(
    (s) => s !== null && s.stack > 0 && s.status !== 'SITTING_OUT'
  ).length;
  const mySeat = seats.find((s) => s?.playerId === myPlayerId);
  const isHost = mySeat?.isHost ?? false;

  if (
    street === 'WAITING' &&
    handNumber > 0 &&
    tableState.matchWinners.length > 0 &&
    tableState.matchWinners[0].reason === 'elimination'
  ) {
    const champ = tableState.matchWinners[0];
    return (
      <div className="flex flex-col items-center gap-3 text-center text-white">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#0c1a15]/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#f6d27a]">
          <Trophy className="h-3.5 w-3.5" />
          Table Champion
        </div>
        <div className="flex flex-col items-center gap-0.5">
          <div className="text-lg sm:text-xl font-extrabold tracking-tight">
            {champ.name} Won the Table
          </div>
          <div className="text-xs font-medium text-white/75">
            All opponents eliminated
          </div>
        </div>
        {isHost && onRestartGame ? (
          <button
            type="button"
            onClick={onRestartGame}
            className="flex h-10 items-center gap-2 rounded-[11px] bg-white px-6 text-[13px] font-extrabold text-[#103b2d] shadow-lg transition hover:-translate-y-0.5 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Play Again
          </button>
        ) : (
          <div className="rounded-xl border border-white/20 bg-black/30 px-4 py-2 text-xs font-medium text-white/90">
            Waiting for players to rebuy or host to restart...
          </div>
        )}
      </div>
    );
  }

  if (street === 'WAITING' && handNumber === 0) {
    return (
      <div className="flex flex-col items-center gap-3 text-center text-white">
        <div className="flex flex-col items-center gap-0.5">
          <div className="text-lg sm:text-xl font-extrabold tracking-tight">Ready to Deal</div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
            No-Limit Hold&apos;em · {settings.smallBlind}/{settings.bigBlind}
          </div>
        </div>

        {isHost ? (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              disabled={seatedCount < 2}
              onClick={onStartGame}
              className="flex h-10 items-center gap-2 rounded-[11px] bg-white px-6 text-[13px] font-extrabold text-[#103b2d] shadow-lg transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Deal First Hand
            </button>
            {seatedCount < 2 && (
              <span className="text-xs text-white/75">
                Awaiting guests at the table ({seatedCount}/2 seated)
              </span>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-white/20 bg-black/30 px-4 py-2 text-xs font-medium text-white/90 backdrop-blur-sm">
            Awaiting the host to deal the opening hand...
          </div>
        )}
      </div>
    );
  }

  const winningCardSet = new Set(
    street === 'SHOWDOWN' ? winners.flatMap((w) => w.winningCards ?? []) : []
  );
  const hasWinningHighlight = winningCardSet.size > 0;

  return (
    <div className={`flex flex-col items-center ${compact ? 'gap-2' : 'gap-3'}`}>
      {/* Clean Pot Pill */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
        <div
          className={`flex items-center rounded-full border border-white/20 bg-[#0c1a15]/80 text-white shadow-md backdrop-blur-sm ${
            compact ? 'gap-1.5 px-3 py-1' : 'gap-2 px-3.5 py-1.5'
          }`}
        >
          <span
            className={`inline-block rounded-full bg-[#f5b942] ring-2 ring-[#f5b942]/30 ${
              compact ? 'h-2 w-2' : 'h-2.5 w-2.5'
            }`}
          />
          <span
            className={`font-bold uppercase tracking-[0.08em] text-white/75 ${
              compact ? 'text-[10px]' : 'text-[11px]'
            }`}
          >
            Pot
          </span>
          <span
            className={`tabular-nums-club font-extrabold tracking-tight text-white ${
              compact ? 'text-sm' : 'text-[15px]'
            }`}
          >
            {potTotal.toLocaleString()}
          </span>
        </div>
        {pots.length > 1 &&
          pots.map((p, idx) => (
            <span
              key={idx}
              className={`tabular-nums-club rounded-full border border-white/20 bg-[#0c1a15]/80 font-bold text-white/90 shadow ${
                compact ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1 text-xs'
              }`}
            >
              {idx === 0 ? 'Main' : `Side ${idx}`}: {p.amount.toLocaleString()}
            </span>
          ))}
      </div>

      {/* 5 Community Card Slots */}
      <div className={`flex items-center ${compact ? 'gap-1' : 'gap-2 sm:gap-2.5'}`}>
        {[0, 1, 2, 3, 4].map((idx) => {
          const card = communityCards[idx] ?? null;
          if (!card) {
            return (
              <div
                key={idx}
                className="h-[60px] w-[42px] sm:h-24 sm:w-[68px] rounded-[8px] sm:rounded-[10px] border border-dashed border-[var(--felt-slot-border)] bg-[var(--felt-slot-bg)]"
              />
            );
          }
          const isWinningBoardCard = hasWinningHighlight && winningCardSet.has(card);
          return (
            <PlayingCard
              key={idx}
              card={card}
              size="lg"
              highlight={isWinningBoardCard}
              dimmed={hasWinningHighlight && !isWinningBoardCard}
              backTheme={cardBackTheme}
            />
          );
        })}
      </div>

      {/* Showdown Winner Banner */}
      {street === 'SHOWDOWN' && winners.length > 0 && (
        <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {winners.map((w, idx) => (
            <div
              key={idx}
              className={`rounded-full border border-[var(--accent-border)] bg-[var(--bg-surface)] font-semibold text-[var(--text-primary)] shadow-lg ${
                compact ? 'px-3 py-1 text-[11px]' : 'px-4 py-1.5 text-xs sm:text-[13px]'
              }`}
            >
              <span className="mr-1 text-[var(--accent)]">♠</span>
              <span className="font-bold">{w.playerName}</span>{' '}
              <span className="tabular-nums-club font-extrabold text-[var(--accent-text)]">
                +{w.amountWon.toLocaleString()}
              </span>{' '}
              <span className="text-[var(--text-secondary)]">({w.handName})</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
