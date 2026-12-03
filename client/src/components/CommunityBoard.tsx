import { Play } from 'lucide-react';
import type { ClientTableState } from '@pokeromatic/shared';
import { PlayingCard } from './PlayingCard';

interface CommunityBoardProps {
  tableState: ClientTableState;
  compact?: boolean;
  onStartGame: () => void;
}

export function CommunityBoard({
  tableState,
  compact = false,
  onStartGame,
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

  if (street === 'WAITING' && handNumber === 0) {
    return (
      <div className="flex flex-col items-center gap-3.5 text-center">
        <div className="flex flex-col items-center gap-0.5">
          <div className="font-serif-club text-xl sm:text-2xl font-bold tracking-[0.18em] text-[#e8c97e]">
            POKEROMATIC
          </div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#d4af63]/65">
            No-Limit Hold&apos;em • {settings.smallBlind}/{settings.bigBlind}
          </div>
        </div>

        {isHost ? (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              disabled={seatedCount < 2}
              onClick={onStartGame}
              className="btn-brass flex items-center gap-2 rounded-xl px-7 py-2.5 text-sm font-extrabold tracking-wide uppercase transition disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Deal First Hand
            </button>
            {seatedCount < 2 && (
              <span className="text-xs text-[#d6ccb8]/70">
                Awaiting guests at the table ({seatedCount}/2 seated)
              </span>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-[#d4af63]/25 bg-[#120d0a]/65 px-5 py-2.5 text-xs tracking-wide text-[#e5d8be] shadow-lg backdrop-blur-sm">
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
      {/* Engraved Brass & Obsidian Pot Plaque */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
        <div
          className={`flex items-center rounded-full border border-[#e8c97e]/55 bg-[#120d0a]/92 shadow-xl backdrop-blur-sm ${
            compact ? 'gap-1.5 px-3 py-1' : 'gap-2.5 px-4 py-1.5'
          }`}
        >
          <span
            className={`inline-block rounded-full border-2 border-dashed border-[#faf3e0] bg-[#c97e24] shadow-sm ${
              compact ? 'h-3 w-3' : 'h-4 w-4'
            }`}
          />
          <span
            className={`font-extrabold uppercase tracking-[0.14em] text-[#e8c97e] ${
              compact ? 'text-[10px]' : 'text-xs'
            }`}
          >
            Pot
          </span>
          <span
            className={`tabular-nums-club font-extrabold tracking-tight text-[#fff7e6] ${
              compact ? 'text-sm' : 'text-lg'
            }`}
          >
            {potTotal.toLocaleString()}
          </span>
        </div>
        {pots.length > 1 &&
          pots.map((p, idx) => (
            <span
              key={idx}
              className={`tabular-nums-club rounded-full border border-[#d4af63]/35 bg-[#120d0a]/85 font-bold text-[#f5ede0] shadow ${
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
                className="h-[60px] w-[42px] sm:h-24 sm:w-[66px] md:h-26 md:w-[74px] rounded-md sm:rounded-lg border border-[#d4af63]/22 bg-[#041911]/45 shadow-inner"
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

      {/* Showdown Winner Velvet Ribbon */}
      {street === 'SHOWDOWN' && winners.length > 0 && (
        <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {winners.map((w, idx) => (
            <div
              key={idx}
              className={`rounded-xl border border-[#e8c97e]/70 bg-gradient-to-r from-[#24160b]/95 via-[#332010]/95 to-[#24160b]/95 font-semibold text-[#fff7e6] shadow-xl ${
                compact ? 'px-2.5 py-1 text-[11px]' : 'px-4 py-1.5 text-sm'
              }`}
            >
              <span className="text-[#f0d590] mr-1">♦</span>
              <span className="font-extrabold text-[#fff7e6]">{w.playerName}</span>{' '}
              <span className="tabular-nums-club font-extrabold text-[#f7df9c]">
                +{w.amountWon.toLocaleString()}
              </span>{' '}
              <span className="text-[#e2d4bc]">({w.handName})</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
