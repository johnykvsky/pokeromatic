import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type { CardBackTheme, SeatState } from '@pokeromatic/shared';
import { AvatarBadge } from './AvatarBadge';
import { PlayingCard } from './PlayingCard';

interface SeatPodProps {
  seat: SeatState | null;
  seatIndex: number;
  isMe: boolean;
  cardSide: 'top' | 'bottom' | 'left' | 'right';
  compact?: boolean;
  canSitHere: boolean;
  isActiveTurn: boolean;
  turnDeadlineMs: number | null;
  turnTimerSeconds: number;
  isSpeaking: boolean;
  isWinner: boolean;
  isMatchWinner?: boolean;
  winningCountTarget?: number;
  myHandName?: string | null;
  winningCards: Set<string> | null;
  hasShowdownHighlight: boolean;
  cardBackTheme: CardBackTheme;
  peerVolume: number;
  peerLocalMuted: boolean;
  onSit: (seatIndex: number) => void;
  onSetPeerVolume: (playerId: string, volume: number) => void;
  onSetPeerMuted: (playerId: string, muted: boolean) => void;
}

export function SeatPod({
  seat,
  seatIndex,
  isMe,
  cardSide,
  compact = false,
  canSitHere,
  isActiveTurn,
  turnDeadlineMs,
  turnTimerSeconds,
  isSpeaking,
  isWinner,
  isMatchWinner = false,
  winningCountTarget = 0,
  myHandName = null,
  winningCards,
  hasShowdownHighlight,
  cardBackTheme,
  peerVolume,
  peerLocalMuted,
  onSit,
  onSetPeerVolume,
  onSetPeerMuted,
}: SeatPodProps) {
  const [showAudioMenu, setShowAudioMenu] = useState(false);
  const [timerPct, setTimerPct] = useState(100);

  useEffect(() => {
    if (!isActiveTurn || !turnDeadlineMs || turnTimerSeconds <= 0) {
      setTimerPct(100);
      return;
    }
    const totalMs = turnTimerSeconds * 1000;
    const tick = () => {
      const remaining = Math.max(0, turnDeadlineMs - Date.now());
      setTimerPct(Math.min(100, (remaining / totalMs) * 100));
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [isActiveTurn, turnDeadlineMs, turnTimerSeconds]);

  if (!seat) {
    if (!canSitHere) {
      // Minimal understated seat marker when already seated so the table stays clean
      return (
        <div
          className={`rounded-full border border-[#d4af63]/15 bg-[#120c08]/35 ${
            compact ? 'h-5 w-5' : 'h-7 w-7'
          }`}
        />
      );
    }
    return (
      <button
        type="button"
        onClick={() => onSit(seatIndex)}
        className={`flex items-center justify-center rounded-xl border border-dashed border-[#d4af63]/45 bg-[#140e0a]/80 font-semibold tracking-wide text-[#e8c97e] shadow-lg backdrop-blur-sm transition hover:border-[#f0d590] hover:bg-[#241810]/90 cursor-pointer ${
          compact ? 'h-9 w-24 text-[10px]' : 'h-12 w-32 text-xs'
        }`}
      >
        {compact ? `+ Seat ${seatIndex + 1}` : `+ Take Seat ${seatIndex + 1}`}
      </button>
    );
  }

  const isFolded = seat.status === 'FOLDED';
  const showFoldedCardsToSelf = isMe && isFolded && seat.holeCards !== null;

  const actionPillClass = (() => {
    const txt = seat.lastActionText ?? '';
    if (txt.startsWith('CHECK')) return 'border-[#2f855a]/50 bg-[#0d2e20]/90 text-[#9ae6b4]';
    if (txt.startsWith('CALL')) return 'border-[#4a7bb5]/50 bg-[#12263f]/90 text-[#bfdbfe]';
    if (txt.startsWith('BET') || txt.startsWith('RAISE'))
      return 'border-[#d4af63]/55 bg-[#2e1e0c]/95 text-[#f3d999]';
    if (txt.startsWith('ALL-IN'))
      return 'border-[#e8c97e]/70 bg-[#5c1622]/95 text-[#fde6b0]';
    return 'border-[#d4af63]/15 bg-[#140f0c]/85 text-[#a89b88]';
  })();

  const statusPills = (seat.currentBet > 0 || seat.lastActionText) && (
    <div className="flex items-center gap-1">
      {seat.currentBet > 0 && (
        <span
          className={`tabular-nums-club inline-flex items-center rounded-full border border-[#e8c97e]/60 bg-[#1a120b]/95 font-extrabold text-[#fff5dc] shadow-md ${
            compact ? 'gap-1 px-1.5 py-0.2 text-[10px]' : 'gap-1.5 px-2.5 py-0.5 text-xs'
          }`}
        >
          <span
            className={`inline-block rounded-full border-2 border-dashed border-[#faf3e0] bg-[#c97e24] ${
              compact ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5'
            }`}
          />
          {seat.currentBet.toLocaleString()}
        </span>
      )}
      {seat.lastActionText && (
        <span
          className={`rounded-full border font-extrabold uppercase tracking-wide shadow-sm ${actionPillClass} ${
            compact ? 'px-1.5 py-0.2 text-[9px]' : 'px-2.5 py-0.5 text-[11px]'
          }`}
        >
          {seat.lastActionText}
        </span>
      )}
    </div>
  );

  const isRevealedOpponent = !isMe && seat.holeCards !== null;
  const cardSize: 'xs' | 'sm' | 'md' = compact ? (isMe ? 'sm' : 'xs') : isMe ? 'md' : 'sm';

  const holeCardsBlock = seat.hasCards && (seat.holeCards !== null || !isFolded) && (
    <div
      className={`relative flex items-center ${
        cardSide === 'top'
          ? compact
            ? 'z-30 -mb-1 gap-1'
            : 'z-30 -mb-1 gap-1.5'
          : cardSide === 'bottom'
            ? 'z-30 -mt-1 gap-1'
            : isRevealedOpponent
              ? 'z-30 gap-1'
              : 'z-20 gap-0.5'
      }`}
    >
      {seat.holeCards ? (
        <>
          {[0, 1].map((cardIdx) => {
            const c = seat.holeCards![cardIdx];
            const isCardWinner = winningCards ? winningCards.has(c) : false;
            const isCardDimmed =
              hasShowdownHighlight &&
              !seat.cardsRevealed &&
              !showFoldedCardsToSelf &&
              !isCardWinner;
            return (
              <PlayingCard
                key={cardIdx}
                card={c}
                size={cardSize}
                folded={showFoldedCardsToSelf && !seat.cardsRevealed}
                dimmed={isCardDimmed}
                highlight={isCardWinner || seat.cardsRevealed}
                backTheme={cardBackTheme}
              />
            );
          })}
        </>
      ) : (
        <>
          <div className="-rotate-4">
            <PlayingCard card={null} size={cardSize} backTheme={cardBackTheme} />
          </div>
          <div className="rotate-4 -ml-2">
            <PlayingCard card={null} size={cardSize} backTheme={cardBackTheme} />
          </div>
        </>
      )}
      {isMe && myHandName && !isFolded && (
        <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#d4af63]/45 bg-[#140e0a]/92 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#f3d999] shadow-md backdrop-blur-sm z-40">
          {myHandName}
        </span>
      )}
      {showFoldedCardsToSelf && !seat.cardsRevealed && (
        <span className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 rounded border border-[#d4af63]/35 bg-[#140e0a]/90 px-1.5 py-0.5 text-center text-[10px] font-bold tracking-[0.2em] text-[#d6c7ae]">
          FOLDED
        </span>
      )}
      {seat.allInEquity !== null && (
        <span
          title={`All-in win equity: ${seat.allInEquity}%`}
          className={`tabular-nums-club pointer-events-none absolute inset-x-0 -bottom-2.5 mx-auto w-fit rounded-full border px-2 py-0.2 text-center text-[11px] font-extrabold tracking-wide shadow-md z-40 ${
            seat.allInEquity === 100
              ? 'border-[#f3d999] bg-[#3d2a0d]/95 text-[#fff5cc]'
              : seat.allInEquity >= 50
                ? 'border-[#6ee7b7]/75 bg-[#0b2e1f]/95 text-[#a7f3d0]'
                : seat.allInEquity > 0
                  ? 'border-[#f59e0b]/65 bg-[#331a0c]/95 text-[#fde68a]'
                  : 'border-[#f87171]/55 bg-[#2d0f15]/95 text-[#fca5a5]'
          }`}
        >
          {seat.allInEquity}%
        </span>
      )}
      {seat.cardsRevealed && seat.allInEquity === null && (
        <span className="pointer-events-none absolute inset-x-0 -bottom-2.5 mx-auto w-fit rounded border border-[#e8c97e]/65 bg-[#24190e]/95 px-1.5 py-0.2 text-center text-[9px] font-extrabold tracking-[0.18em] text-[#f3d999] shadow z-40">
          SHOWN
        </span>
      )}
    </div>
  );

  const plaqueBlock = (
    <div
      onClick={() => {
        if (!isMe && seat.isVoiceJoined) setShowAudioMenu((v) => !v);
      }}
      className={`relative z-20 overflow-hidden border shadow-[0_8px_22px_rgba(0,0,0,0.65)] backdrop-blur-md transition ${
        compact
          ? isMe
            ? 'w-[164px] rounded-xl px-2 py-1'
            : 'w-[106px] rounded-xl px-1.5 py-1'
          : 'w-[216px] rounded-2xl px-2.5 pt-1.5 pb-1.5'
      } ${!isMe && seat.isVoiceJoined ? 'cursor-pointer' : ''} ${
        isMatchWinner
          ? 'border-[#f5dc99] bg-gradient-to-b from-[#3b2910]/95 to-[#1b1208]/95 shadow-[0_0_28px_rgba(243,217,153,0.55)] ring-1 ring-[#f5dc99]/60'
          : isActiveTurn
            ? 'border-[#e8c97e] bg-gradient-to-b from-[#241a13]/95 to-[#16100b]/95 shadow-[0_0_22px_rgba(212,175,99,0.32)]'
            : isWinner
              ? 'border-[#e8c97e] bg-gradient-to-b from-[#1a2e22]/95 to-[#101c15]/95 shadow-[0_0_22px_rgba(212,175,99,0.35)]'
              : isFolded || seat.status === 'SITTING_OUT' || seat.status === 'BUSTED'
                ? 'border-[#d4af63]/15 bg-[#120d0a]/80 opacity-70'
                : 'border-[#d4af63]/30 bg-gradient-to-b from-[#1c140f]/95 to-[#120d0a]/95'
      }`}
    >
      {/* Row 1: Medallion Avatar + Full-Width Name & Stack */}
      <div className={`flex items-center ${compact ? 'gap-1.5' : 'gap-2'}`}>
        <AvatarBadge
          avatarId={seat.avatarId}
          size={compact ? 'xs' : 'sm'}
          isSpeaking={isSpeaking}
          isVoiceJoined={seat.isVoiceJoined}
          isMuted={seat.isMuted}
        />
        <div className="min-w-0 flex-1">
          <div
            title={seat.name}
            className={`truncate font-bold leading-snug text-[#faf4e8] ${
              compact ? 'text-[11px]' : 'text-[13px]'
            }`}
          >
            {seat.name}
          </div>
          <div className="flex items-center gap-1 leading-tight">
            <span
              className={`tabular-nums-club font-extrabold text-[#f7df9c] ${
                compact ? 'text-[11px]' : 'text-[14px]'
              }`}
            >
              {seat.stack.toLocaleString()}
            </span>
            {isMatchWinner && (
              <span
                title="Winning count game winner"
                className={`inline-flex items-center gap-0.5 rounded border border-[#f3d999]/75 bg-gradient-to-r from-[#5c3e12] to-[#3a260b] font-black uppercase tracking-wider text-[#fff2c6] shadow-[0_0_10px_rgba(243,217,153,0.45)] ${
                  compact ? 'px-1 text-[8px]' : 'px-1.5 py-0.2 text-[9px]'
                }`}
              >
                {compact ? '👑' : '👑 WINNER'}
              </span>
            )}
            {seat.isBot && !compact && (
              <span className="rounded border border-[#d4af63]/35 bg-[#261b10] px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider text-[#d4af63]">
                BOT
              </span>
            )}
            {!seat.isConnected && (
              <span className="text-[9px] font-medium text-[#f08c97]">(off)</span>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Engraved Win & Rebuy Badges + Clay Dealer / Blind Chips */}
      <div
        className={`flex items-center justify-between border-t border-[#d4af63]/15 ${
          compact ? 'mt-1 pt-0.5' : 'mt-1.5 pt-1'
        }`}
      >
        <div className="flex items-center gap-1">
          <span
            title={
              winningCountTarget > 0
                ? `Session wins (${seat.wins}/${winningCountTarget})`
                : 'Session wins'
            }
            className={`tabular-nums-club inline-flex items-center gap-0.5 rounded-full border font-extrabold ${
              compact ? 'px-1.5 text-[9px]' : 'px-2 py-0.2 text-[11px]'
            } ${
              seat.wins < 0
                ? 'border-[#9e1c2b]/55 bg-[#331218]/95 text-[#f7b8c0]'
                : 'border-[#d4af63]/45 bg-[#2a1f12]/95 text-[#f7df9c]'
            }`}
          >
            🏆 {seat.wins}
          </span>
          {seat.rebuys > 0 && (
            <span
              title={`Rebuys: ${seat.rebuys}`}
              className={`tabular-nums-club inline-flex items-center gap-0.5 rounded-full border border-[#b45309]/55 bg-[#3b1a14]/95 font-extrabold text-[#f5b49b] ${
                compact ? 'px-1 text-[9px]' : 'px-1.5 py-0.2 text-[11px]'
              }`}
            >
              ↻ {seat.rebuys}
            </span>
          )}
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1">
          {seat.isDealer && (
            <span
              title="Dealer"
              className={`flex items-center justify-center rounded-full border border-[#a88234] bg-[#faf4e6] font-black text-[#18110a] shadow ${
                compact ? 'h-4 w-4 text-[9px]' : 'h-5 w-5 text-[11px]'
              }`}
            >
              D
            </span>
          )}
          {seat.isSmallBlind && (
            <span
              title="Small Blind"
              className={`flex items-center justify-center rounded-full border border-dashed border-[#dbeafe]/80 bg-[#183860] font-extrabold tracking-wide text-[#f0f7ff] shadow ${
                compact ? 'h-4 px-1 text-[8px]' : 'h-5 px-1.5 text-[10px]'
              }`}
            >
              SB
            </span>
          )}
          {seat.isBigBlind && (
            <span
              title="Big Blind"
              className={`flex items-center justify-center rounded-full border border-dashed border-[#fde6c4]/80 bg-[#7e1928] font-extrabold tracking-wide text-[#fff4ec] shadow ${
                compact ? 'h-4 px-1 text-[8px]' : 'h-5 px-1.5 text-[10px]'
              }`}
            >
              BB
            </span>
          )}
        </div>
      </div>

      {/* Turn Timer Bar pinned along bottom edge (zero layout shift) */}
      {isActiveTurn && turnTimerSeconds > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-[#2a1e14]/90">
          <div
            className="h-full bg-gradient-to-r from-[#b88b35] to-[#f3d999] transition-all duration-100"
            style={{ width: `${timerPct}%` }}
          />
        </div>
      )}
    </div>
  );

  return (
    <div className={`relative flex flex-col items-center select-none ${compact ? 'gap-0.5' : 'gap-1'}`}>
      {cardSide === 'top' ? (
        <>
          {holeCardsBlock}
          {plaqueBlock}
        </>
      ) : cardSide === 'bottom' ? (
        <>
          {plaqueBlock}
          {holeCardsBlock}
        </>
      ) : (
        <div className="relative flex items-center justify-center">
          {cardSide === 'left' && holeCardsBlock && (
            <div className="absolute right-full top-1/2 -translate-y-1/2 mr-1.5 z-30">
              {holeCardsBlock}
            </div>
          )}
          {plaqueBlock}
          {cardSide === 'right' && holeCardsBlock && (
            <div className="absolute left-full top-1/2 -translate-y-1/2 ml-1.5 z-30">
              {holeCardsBlock}
            </div>
          )}
        </div>
      )}

      {/* Status / Current Bet Chips (fixed-height slot so plaques never jump) */}
      <div className={`flex items-center justify-center ${compact ? 'h-4' : 'h-6'}`}>
        {statusPills}
      </div>

      {/* Per-Player Voice Volume Popover */}
      {showAudioMenu && !isMe && seat.isVoiceJoined && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-full z-30 mt-1.5 w-48 rounded-xl border border-[#d4af63]/35 bg-[#18110d] p-3 shadow-2xl"
        >
          <div className="mb-2 flex items-center justify-between text-xs text-[#f3ead8]">
            <span className="font-semibold truncate">{seat.name}</span>
            <button
              type="button"
              onClick={() => onSetPeerMuted(seat.playerId, !peerLocalMuted)}
              className="rounded p-1 hover:bg-[#d4af63]/15 cursor-pointer"
              title={peerLocalMuted ? 'Unmute locally' : 'Mute locally'}
            >
              {peerLocalMuted ? (
                <VolumeX className="h-3.5 w-3.5 text-[#d9707c]" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[#e8c97e]" />
              )}
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={peerLocalMuted ? 0 : peerVolume}
            onChange={(e) => onSetPeerVolume(seat.playerId, Number(e.target.value))}
            className="brass-slider w-full"
          />
        </div>
      )}
    </div>
  );
}
