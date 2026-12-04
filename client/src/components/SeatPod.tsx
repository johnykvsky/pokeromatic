import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type { CardBackTheme, SeatState } from '@pokerosan/shared';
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
      return (
        <div
          className={`rounded-full border border-dashed border-[var(--pod-empty-border)] bg-[var(--pod-empty-bg)] ${
            compact ? 'h-5 w-5' : 'h-6 w-6'
          }`}
        />
      );
    }
    return (
      <button
        type="button"
        onClick={() => onSit(seatIndex)}
        className={`flex items-center justify-center rounded-xl border border-dashed border-[var(--accent-border)] bg-[var(--bg-surface)] font-semibold text-[var(--accent-text)] shadow-[var(--shadow-sm)] transition hover:border-[var(--accent)] hover:bg-[var(--bg-surface-hover)] cursor-pointer ${
          compact ? 'h-9 w-24 text-[10px]' : 'h-11 w-32 text-xs'
        }`}
      >
        {compact ? `+ Seat ${seatIndex + 1}` : `+ Take Seat ${seatIndex + 1}`}
      </button>
    );
  }

  const isFolded = seat.status === 'FOLDED';
  const isInactive = isFolded || seat.status === 'SITTING_OUT' || seat.status === 'BUSTED';
  const showFoldedCardsToSelf = isMe && isFolded && seat.holeCards !== null;

  // Solid opaque action status pills
  const actionPillClass = (() => {
    const txt = seat.lastActionText ?? '';
    if (txt.startsWith('CHECK')) {
      return 'border-[var(--tag-check-border)] bg-[var(--tag-check-bg)] text-[var(--tag-check-text)]';
    }
    if (txt.startsWith('CALL')) {
      return 'border-[var(--tag-call-border)] bg-[var(--tag-call-bg)] text-[var(--tag-call-text)]';
    }
    if (txt.startsWith('BET') || txt.startsWith('RAISE')) {
      return 'border-[var(--tag-raise-border)] bg-[var(--tag-raise-bg)] text-[var(--tag-raise-text)]';
    }
    if (txt.startsWith('ALL-IN')) {
      return 'border-[var(--tag-allin-border)] bg-[var(--tag-allin-bg)] text-[var(--tag-allin-text)]';
    }
    return 'border-[var(--tag-fold-border)] bg-[var(--tag-fold-bg)] text-[var(--tag-fold-text)]';
  })();

  const statusPills = (seat.currentBet > 0 || seat.lastActionText) && (
    <div className="flex items-center gap-1">
      {seat.currentBet > 0 && (
        <span
          className={`tabular-nums-club inline-flex items-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] font-extrabold text-[var(--text-primary)] shadow-[var(--shadow-sm)] ${
            compact ? 'gap-1 px-1.5 py-0.5 text-[10px]' : 'gap-1.5 px-2.5 py-0.5 text-[11px]'
          }`}
        >
          <span
            className={`inline-block rounded-full bg-[var(--gold)] ${
              compact ? 'h-2 w-2' : 'h-2.5 w-2.5'
            }`}
          />
          {seat.currentBet.toLocaleString()}
        </span>
      )}
      {seat.lastActionText && (
        <span
          className={`rounded-full border font-extrabold uppercase tracking-wide ${actionPillClass} ${
            compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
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
            : 'z-30 -mb-1.5 gap-1.5'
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
          <div className="-rotate-5">
            <PlayingCard card={null} size={cardSize} backTheme={cardBackTheme} />
          </div>
          <div className="rotate-5 -ml-2.5">
            <PlayingCard card={null} size={cardSize} backTheme={cardBackTheme} />
          </div>
        </>
      )}
      {isMe && myHandName && !isFolded && (
        <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-text)] shadow-[var(--shadow-sm)] z-40">
          {myHandName}
        </span>
      )}
      {showFoldedCardsToSelf && !seat.cardsRevealed && (
        <span className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 rounded border border-[var(--border-default)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-center text-[10px] font-bold tracking-[0.14em] text-[var(--text-secondary)] shadow-sm">
          FOLDED
        </span>
      )}
      {seat.allInEquity !== null && (
        <span
          title={`All-in win equity: ${seat.allInEquity}%`}
          className={`tabular-nums-club pointer-events-none absolute inset-x-0 -bottom-2.5 mx-auto w-fit rounded-full border px-2 py-0.5 text-center text-[10.5px] font-extrabold shadow-sm z-40 ${
            seat.allInEquity === 100
              ? 'border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-text)]'
              : seat.allInEquity >= 50
                ? 'border-[var(--tag-check-border)] bg-[var(--tag-check-bg)] text-[var(--tag-check-text)]'
                : seat.allInEquity > 0
                  ? 'border-[var(--tag-raise-border)] bg-[var(--tag-raise-bg)] text-[var(--tag-raise-text)]'
                  : 'border-[var(--tag-allin-border)] bg-[var(--tag-allin-bg)] text-[var(--tag-allin-text)]'
          }`}
        >
          {seat.allInEquity}%
        </span>
      )}
      {seat.cardsRevealed && seat.allInEquity === null && (
        <span className="pointer-events-none absolute inset-x-0 -bottom-2.5 mx-auto w-fit rounded border border-[var(--accent-border)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-center text-[9px] font-extrabold tracking-[0.14em] text-[var(--accent-text)] shadow z-40">
          SHOWN
        </span>
      )}
    </div>
  );

  // Fully opaque pods — folded seats use solid muted styling with zero transparency
  const podStateClass = isMatchWinner
    ? 'border-[var(--pod-match-winner-border)] bg-[var(--pod-match-winner-bg)] ring-2 ring-[var(--gold-border)] shadow-[var(--pod-shadow)]'
    : isActiveTurn
      ? 'border-[var(--accent)] bg-[var(--pod-bg)] ring-3 ring-[var(--pod-active-ring)] shadow-[var(--pod-shadow)]'
      : isWinner
        ? 'border-[var(--pod-winner-border)] bg-[var(--pod-winner-bg)] ring-3 ring-[var(--pod-active-ring)] shadow-[var(--pod-shadow)]'
        : isInactive
          ? 'border-[var(--pod-folded-border)] bg-[var(--pod-folded-bg)] shadow-[var(--shadow-sm)]'
          : 'border-[var(--pod-border)] bg-[var(--pod-bg)] shadow-[var(--pod-shadow)]';

  const plaqueBlock = (
    <div
      onClick={() => {
        if (!isMe && seat.isVoiceJoined) setShowAudioMenu((v) => !v);
      }}
      className={`relative z-20 overflow-hidden border transition ${
        compact
          ? isMe
            ? 'w-[162px] rounded-xl px-2 py-1.5'
            : 'w-[106px] rounded-xl px-1.5 py-1'
          : 'w-[192px] rounded-[14px] px-2.5 py-2'
      } ${!isMe && seat.isVoiceJoined ? 'cursor-pointer' : ''} ${podStateClass}`}
    >
      {/* Row 1: Avatar + Name & Stack */}
      <div className={`flex items-center ${compact ? 'gap-1.5' : 'gap-2'}`}>
        <AvatarBadge
          avatarId={seat.avatarId}
          size={compact ? 'xs' : 'sm'}
          isSpeaking={isSpeaking}
          isVoiceJoined={seat.isVoiceJoined}
          isMuted={seat.isMuted}
          desaturated={isInactive}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <div
              title={seat.name}
              className={`truncate font-bold leading-snug ${
                isInactive ? 'text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
              } ${compact ? 'text-[11px]' : 'text-[12.5px]'}`}
            >
              {seat.name}
            </div>
            {seat.isBot && !compact && (
              <span className="shrink-0 rounded border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] px-1 text-[9px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                Bot
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 leading-tight">
            <span
              className={`tabular-nums-club font-extrabold ${
                isInactive ? 'text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
              } ${compact ? 'text-[11px]' : 'text-[13.5px]'}`}
            >
              {seat.stack.toLocaleString()}
            </span>
            {isMatchWinner && (
              <span
                title="Table winner"
                className={`inline-flex items-center gap-0.5 rounded border border-[var(--gold-border)] bg-[var(--gold-soft)] font-extrabold uppercase tracking-wider text-[var(--gold-text)] ${
                  compact ? 'px-1 text-[8px]' : 'px-1.5 py-0.5 text-[9px]'
                }`}
              >
                {compact ? '👑' : '👑 WINNER'}
              </span>
            )}
            {!seat.isConnected && (
              <span className="text-[9px] font-semibold text-[var(--danger-text)]">(off)</span>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Wins / Rebuys + Role Chips */}
      <div
        className={`flex items-center justify-between border-t border-[var(--border-subtle)] ${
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
            className={`tabular-nums-club inline-flex items-center gap-0.5 rounded-full font-bold ${
              compact ? 'px-1.5 text-[9px]' : 'px-1.5 py-0.5 text-[10.5px]'
            } ${
              seat.wins < 0
                ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                : 'bg-[var(--gold-soft)] text-[var(--gold-text)]'
            }`}
          >
            🏆 {seat.wins}
          </span>
          {seat.rebuys > 0 && (
            <span
              title={`Rebuys: ${seat.rebuys}`}
              className={`tabular-nums-club inline-flex items-center gap-0.5 rounded-full bg-[var(--danger-soft)] font-bold text-[var(--danger-text)] ${
                compact ? 'px-1 text-[9px]' : 'px-1.5 py-0.5 text-[10.5px]'
              }`}
            >
              ↻ {seat.rebuys}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {seat.isDealer && (
            <span
              title="Dealer"
              className={`flex items-center justify-center rounded-full bg-[var(--text-primary)] font-black text-[var(--bg-surface)] ${
                compact ? 'h-4 w-4 text-[9px]' : 'h-[18px] w-[18px] text-[9.5px]'
              }`}
            >
              D
            </span>
          )}
          {seat.isSmallBlind && (
            <span
              title="Small Blind"
              className={`flex items-center justify-center rounded-full border border-[var(--tag-call-border)] bg-[var(--tag-call-bg)] font-extrabold text-[var(--tag-call-text)] ${
                compact ? 'h-4 px-1 text-[8px]' : 'h-[18px] px-1.5 text-[9.5px]'
              }`}
            >
              SB
            </span>
          )}
          {seat.isBigBlind && (
            <span
              title="Big Blind"
              className={`flex items-center justify-center rounded-full border border-[var(--tag-allin-border)] bg-[var(--tag-allin-bg)] font-extrabold text-[var(--tag-allin-text)] ${
                compact ? 'h-4 px-1 text-[8px]' : 'h-[18px] px-1.5 text-[9.5px]'
              }`}
            >
              BB
            </span>
          )}
        </div>
      </div>

      {/* Slim Turn Timer Bar */}
      {isActiveTurn && turnTimerSeconds > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-[var(--accent-soft)]">
          <div
            className="h-full bg-[var(--accent)] transition-all duration-100"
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
          className="absolute top-full z-30 mt-1.5 w-48 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-popover)]"
        >
          <div className="mb-2 flex items-center justify-between text-xs text-[var(--text-primary)]">
            <span className="font-semibold truncate">{seat.name}</span>
            <button
              type="button"
              onClick={() => onSetPeerMuted(seat.playerId, !peerLocalMuted)}
              className="rounded-lg p-1 hover:bg-[var(--bg-surface-hover)] cursor-pointer"
              title={peerLocalMuted ? 'Unmute locally' : 'Mute locally'}
            >
              {peerLocalMuted ? (
                <VolumeX className="h-3.5 w-3.5 text-[var(--danger-text)]" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[var(--accent)]" />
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
            className="clean-slider w-full"
          />
        </div>
      )}
    </div>
  );
}
