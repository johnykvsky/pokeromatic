import { useEffect, useRef, useState } from 'react';
import type { ClientTableState } from '@pokerosan/shared';
import { CommunityBoard } from './CommunityBoard';
import { SeatPod } from './SeatPod';

interface PokerTableViewProps {
  tableState: ClientTableState;
  speakingPlayerIds: Set<string>;
  getPeerVolume: (playerId: string) => number;
  isPeerMuted: (playerId: string) => boolean;
  onSit: (seatIndex: number) => void;
  onStartGame: () => void;
  onRestartGame?: () => void;
  onSetPeerVolume: (playerId: string, volume: number) => void;
  onSetPeerMuted: (playerId: string, muted: boolean) => void;
}

const DESKTOP_SEAT_LAYOUT: { left: string; top: string; cardSide: 'top' | 'left' | 'right' }[] = [
  { left: '50%', top: '86%', cardSide: 'top' },   // Slot 0: bottom-center (YOU) -> cards above
  { left: '21%', top: '86%', cardSide: 'left' },  // Slot 1: bottom-left -> cards outside (left)
  { left: '16%', top: '62%', cardSide: 'left' },  // Slot 2: lower-left -> cards outside (left)
  { left: '16%', top: '36%', cardSide: 'left' },  // Slot 3: upper-left -> cards outside (left)
  { left: '21%', top: '13%', cardSide: 'left' },  // Slot 4: top-left -> cards outside (left)
  { left: '50%', top: '10%', cardSide: 'right' }, // Slot 5: top-center -> cards on right
  { left: '79%', top: '13%', cardSide: 'right' }, // Slot 6: top-right -> cards outside (right)
  { left: '84%', top: '36%', cardSide: 'right' }, // Slot 7: upper-right -> cards outside (right)
  { left: '84%', top: '62%', cardSide: 'right' }, // Slot 8: lower-right -> cards outside (right)
  { left: '79%', top: '86%', cardSide: 'right' }, // Slot 9: bottom-right -> cards outside (right)
];

const PORTRAIT_SEAT_LAYOUT: { left: string; top: string; cardSide: 'top' | 'bottom' }[] = [
  { left: '50%', top: '89%', cardSide: 'top' },    // Slot 0: bottom-center (YOU)
  { left: '16%', top: '82%', cardSide: 'top' },    // Slot 1: bottom-left
  { left: '15%', top: '66%', cardSide: 'top' },    // Slot 2: lower-left
  { left: '15%', top: '32%', cardSide: 'top' },    // Slot 3: upper-left
  { left: '16%', top: '15%', cardSide: 'top' },    // Slot 4: top-left
  { left: '50%', top: '7%', cardSide: 'bottom' },  // Slot 5: top-center
  { left: '84%', top: '15%', cardSide: 'top' },    // Slot 6: top-right
  { left: '85%', top: '32%', cardSide: 'top' },    // Slot 7: upper-right
  { left: '85%', top: '66%', cardSide: 'top' },    // Slot 8: lower-right
  { left: '84%', top: '82%', cardSide: 'top' },    // Slot 9: bottom-right
];

const DESKTOP_STAGE_W = 1080;
const DESKTOP_STAGE_H = 570;

export function PokerTableView({
  tableState,
  speakingPlayerIds,
  getPeerVolume,
  isPeerMuted,
  onSit,
  onStartGame,
  onRestartGame,
  onSetPeerVolume,
  onSetPeerMuted,
}: PokerTableViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      setBox({ w: el.clientWidth, h: el.clientHeight });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const {
    seats,
    mySeatIndex,
    myPlayerId,
    activeSeatIndex,
    turnDeadlineMs,
    settings,
    winners,
    matchWinners,
    cardBackTheme,
  } = tableState;
  const winnerIds = new Set(winners.map((w) => w.playerId));
  const matchWinnerIds = new Set(matchWinners.map((w) => w.playerId));
  const winningCardsByPlayer = new Map<string, Set<string>>();
  if (tableState.street === 'SHOWDOWN') {
    for (const w of winners) {
      if (w.winningCards && w.winningCards.length > 0) {
        const existing = winningCardsByPlayer.get(w.playerId) ?? new Set<string>();
        for (const c of w.winningCards) existing.add(c);
        winningCardsByPlayer.set(w.playerId, existing);
      }
    }
  }
  const hasShowdownHighlight = winningCardsByPlayer.size > 0;
  const canSit = mySeatIndex === null;

  const isPortraitMobile = box.w > 0 && box.w < 768 && box.h >= box.w;
  const needsScale =
    !isPortraitMobile && box.w > 0 && (box.w < DESKTOP_STAGE_W || box.h < DESKTOP_STAGE_H);
  const scale = needsScale
    ? Math.min(1, (box.w - 8) / DESKTOP_STAGE_W, (box.h - 8) / DESKTOP_STAGE_H)
    : 1;

  const activeLayout = isPortraitMobile ? PORTRAIT_SEAT_LAYOUT : DESKTOP_SEAT_LAYOUT;

  const stageContent = (
    <div className="relative h-full w-full">
      {/* Airy Modern Table: Matte Outer Rail -> Slim Inner Rim -> Eucalyptus/Pine Felt */}
      <div
        className={`table-rail-outer absolute rounded-[999px] ${
          isPortraitMobile ? 'inset-x-[10%] inset-y-[8%] p-[6px]' : 'inset-x-[16%] inset-y-[16%] p-[8px]'
        }`}
      >
        <div
          className={`table-rail-inner h-full w-full rounded-[999px] ${
            isPortraitMobile ? 'p-[3px]' : 'p-[4px]'
          }`}
        >
          <div
            className={`poker-felt relative flex h-full w-full items-center justify-center rounded-[999px] ${
              isPortraitMobile ? 'p-2' : 'p-4 sm:p-6'
            }`}
          >
            {/* Single Clean Betting Line */}
            <div
              className={`pointer-events-none absolute rounded-[999px] border border-[var(--felt-line)] ${
                isPortraitMobile ? 'inset-[10px]' : 'inset-[14px]'
              }`}
            />

            {/* Minimal Watermark */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center select-none">
              <span
                className={`font-extrabold tracking-[0.26em] text-[var(--felt-watermark)] ${
                  isPortraitMobile ? 'text-lg' : 'text-2xl sm:text-3xl'
                }`}
              >
                POKEROSAN
              </span>
            </div>

            <div className={isPortraitMobile ? 'relative z-10' : 'relative z-10 -mt-1.5'}>
              <CommunityBoard
                tableState={tableState}
                compact={isPortraitMobile}
                onStartGame={onStartGame}
                onRestartGame={onRestartGame}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 10 Seats rotated so local player is always at slot 0 */}
      {seats.map((seat, seatIndex) => {
        const visualSlot =
          mySeatIndex !== null ? (seatIndex - mySeatIndex + 10) % 10 : seatIndex;
        const layout = activeLayout[visualSlot];
        const isMe = seat !== null && seat.playerId === myPlayerId;

        return (
          <div
            key={seatIndex}
            style={{ left: layout.left, top: layout.top }}
            className="absolute w-max -translate-x-1/2 -translate-y-1/2 z-20"
          >
            <SeatPod
              seat={seat}
              seatIndex={seatIndex}
              isMe={isMe}
              cardSide={isMe ? 'top' : layout.cardSide}
              compact={isPortraitMobile}
              canSitHere={canSit && seat === null}
              isActiveTurn={activeSeatIndex === seatIndex}
              turnDeadlineMs={turnDeadlineMs}
              turnTimerSeconds={settings.turnTimerSeconds}
              isSpeaking={seat !== null && speakingPlayerIds.has(seat.playerId)}
              isWinner={seat !== null && winnerIds.has(seat.playerId)}
              isMatchWinner={seat !== null && matchWinnerIds.has(seat.playerId)}
              winningCountTarget={settings.winningCountTarget}
              myHandName={isMe ? tableState.myHandName : null}
              winningCards={seat ? winningCardsByPlayer.get(seat.playerId) ?? null : null}
              hasShowdownHighlight={hasShowdownHighlight}
              cardBackTheme={cardBackTheme}
              peerVolume={seat ? getPeerVolume(seat.playerId) : 1}
              peerLocalMuted={seat ? isPeerMuted(seat.playerId) : false}
              onSit={onSit}
              onSetPeerVolume={onSetPeerVolume}
              onSetPeerMuted={onSetPeerMuted}
            />
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full max-w-[1440px] items-center justify-center overflow-hidden px-1 py-1 sm:px-2 sm:py-2"
    >
      {needsScale ? (
        <div
          style={{
            width: DESKTOP_STAGE_W,
            height: DESKTOP_STAGE_H,
            transform: `scale(${scale})`,
            transformOrigin: 'center center',
          }}
          className="shrink-0"
        >
          {stageContent}
        </div>
      ) : (
        stageContent
      )}
    </div>
  );
}
