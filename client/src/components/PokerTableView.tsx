import { useEffect, useRef, useState } from 'react';
import type { ClientTableState } from '@pokeromatic/shared';
import { CommunityBoard } from './CommunityBoard';
import { SeatPod } from './SeatPod';

interface PokerTableViewProps {
  tableState: ClientTableState;
  speakingPlayerIds: Set<string>;
  getPeerVolume: (playerId: string) => number;
  isPeerMuted: (playerId: string) => boolean;
  onSit: (seatIndex: number) => void;
  onStartGame: () => void;
  onSetPeerVolume: (playerId: string, volume: number) => void;
  onSetPeerMuted: (playerId: string, muted: boolean) => void;
}

const DESKTOP_SEAT_LAYOUT: { left: string; top: string; cardSide: 'top' | 'left' | 'right' }[] = [
  { left: '50%', top: '85%', cardSide: 'top' },   // Slot 0: bottom-center (YOU) -> cards above
  { left: '22%', top: '86%', cardSide: 'left' },  // Slot 1: bottom-left -> cards outside (left)
  { left: '18%', top: '63%', cardSide: 'left' },  // Slot 2: lower-left -> cards outside (left)
  { left: '18%', top: '36%', cardSide: 'left' },  // Slot 3: upper-left -> cards outside (left)
  { left: '22%', top: '13%', cardSide: 'left' },  // Slot 4: top-left -> cards outside (left)
  { left: '50%', top: '10%', cardSide: 'right' }, // Slot 5: top-center -> cards on right
  { left: '78%', top: '13%', cardSide: 'right' }, // Slot 6: top-right -> cards outside (right)
  { left: '82%', top: '36%', cardSide: 'right' }, // Slot 7: upper-right -> cards outside (right)
  { left: '82%', top: '63%', cardSide: 'right' }, // Slot 8: lower-right -> cards outside (right)
  { left: '78%', top: '86%', cardSide: 'right' }, // Slot 9: bottom-right -> cards outside (right)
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

const DESKTOP_STAGE_W = 1100;
const DESKTOP_STAGE_H = 580;

export function PokerTableView({
  tableState,
  speakingPlayerIds,
  getPeerVolume,
  isPeerMuted,
  onSit,
  onStartGame,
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
      {/* Multi-Layer Luxury Table: Mahogany Wood Rim -> Padded Espresso Leather -> British Racing Green Baize */}
      <div
        className={`table-mahogany-rim absolute rounded-[999px] ${
          isPortraitMobile
            ? 'inset-x-[10%] inset-y-[8%] p-[7px]'
            : 'inset-x-[16%] inset-y-[16%] p-[9px] sm:p-[12px]'
        }`}
      >
        <div
          className={`table-leather-rail h-full w-full rounded-[999px] ${
            isPortraitMobile ? 'p-[7px]' : 'p-[9px] sm:p-[13px]'
          }`}
        >
          <div
            className={`poker-felt relative flex h-full w-full items-center justify-center rounded-[999px] ${
              isPortraitMobile ? 'p-2' : 'p-4 sm:p-6'
            }`}
          >
            {/* Inlaid Antique-Brass Betting Line */}
            <div
              className={`pointer-events-none absolute rounded-[999px] border border-[#d4af63]/28 ${
                isPortraitMobile ? 'inset-[8px]' : 'inset-[12px] sm:inset-[16px]'
              }`}
            />
            <div
              className={`pointer-events-none absolute rounded-[999px] border border-[#d4af63]/10 ${
                isPortraitMobile ? 'inset-[11px]' : 'inset-[16px] sm:inset-[20px]'
              }`}
            />

            {/* Subtle Embossed Private Club Watermark */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center opacity-[0.06] select-none">
              <span
                className={`font-serif-club font-bold text-[#f3d999] ${
                  isPortraitMobile
                    ? 'text-xl tracking-[0.2em]'
                    : 'text-3xl sm:text-5xl tracking-[0.3em]'
                }`}
              >
                POKEROMATIC
              </span>
              <span
                className={`mt-1 text-[#f3d999] ${
                  isPortraitMobile
                    ? 'text-[8px] tracking-[0.3em]'
                    : 'text-[10px] sm:text-xs tracking-[0.45em]'
                }`}
              >
                PRIVATE CARD ROOM
              </span>
            </div>

            <div className={isPortraitMobile ? 'relative z-10' : 'relative z-10 -mt-3'}>
              <CommunityBoard
                tableState={tableState}
                compact={isPortraitMobile}
                onStartGame={onStartGame}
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
