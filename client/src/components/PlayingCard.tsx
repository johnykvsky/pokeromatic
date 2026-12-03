import type { Card, CardBackTheme } from '@pokeromatic/shared';

interface PlayingCardProps {
  card: Card | null; // null = face-down card back
  size?: 'xs' | 'sm' | 'md' | 'lg';
  folded?: boolean;
  dimmed?: boolean;
  highlight?: boolean;
  backTheme?: CardBackTheme;
}

const SUIT_SYMBOLS: Record<string, { symbol: string; red: boolean }> = {
  s: { symbol: '♠', red: false },
  h: { symbol: '♥', red: true },
  d: { symbol: '♦', red: true },
  c: { symbol: '♣', red: false },
};

const BACK_PALETTES: Record<
  CardBackTheme,
  { outer: string; inner: string; stroke: string; medallionBg: string }
> = {
  navy: {
    outer: '#0e1b30',
    inner: '#142642',
    stroke: '#d4af63',
    medallionBg: '#0d192b',
  },
  burgundy: {
    outer: '#430f18',
    inner: '#5a1522',
    stroke: '#d9b569',
    medallionBg: '#3c0c14',
  },
  obsidian: {
    outer: '#141210',
    inner: '#1e1a17',
    stroke: '#d9b569',
    medallionBg: '#12100e',
  },
};

export function PlayingCard({
  card,
  size = 'md',
  folded = false,
  dimmed = false,
  highlight = false,
  backTheme = 'navy',
}: PlayingCardProps) {
  const dims =
    size === 'xs'
      ? 'h-[38px] w-[27px] text-[10px] rounded-[4px]'
      : size === 'sm'
        ? 'h-[54px] w-[38px] text-xs rounded-[5px]'
        : size === 'lg'
          ? 'h-[60px] w-[42px] sm:h-24 sm:w-[66px] md:h-26 md:w-[74px] text-sm sm:text-lg rounded-md sm:rounded-lg'
          : 'h-20 w-14 text-base rounded-lg';

  if (!card) {
    const pal = BACK_PALETTES[backTheme] ?? BACK_PALETTES.navy;
    const patId = `clubLattice-${backTheme}`;
    return (
      <div
        className={`${dims} relative flex items-center justify-center border border-[#d6cbb8] bg-[#f7f1e3] p-[3px] shadow-[0_6px_14px_rgba(0,0,0,0.55)] select-none`}
      >
        <svg viewBox="0 0 80 112" className="h-full w-full rounded-[3px]" aria-hidden="true">
          <defs>
            <pattern id={patId} width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill={pal.inner} />
              <path
                d="M6 0 L12 6 L6 12 L0 6 Z"
                fill="none"
                stroke={pal.stroke}
                strokeWidth="0.7"
                strokeOpacity="0.58"
              />
              <circle cx="6" cy="6" r="0.85" fill={pal.stroke} fillOpacity="0.65" />
            </pattern>
          </defs>

          {/* Outer colored border */}
          <rect x="0" y="0" width="80" height="112" rx="4" fill={pal.outer} />

          {/* Ornate inner gold double-frame with diamond filigree lattice */}
          <rect
            x="3.5"
            y="3.5"
            width="73"
            height="105"
            rx="2.5"
            fill={`url(#${patId})`}
            stroke={pal.stroke}
            strokeWidth="1.25"
            strokeOpacity="0.92"
          />
          <rect
            x="6.5"
            y="6.5"
            width="67"
            height="99"
            rx="1.8"
            fill="none"
            stroke={pal.stroke}
            strokeWidth="0.7"
            strokeOpacity="0.65"
          />

          {/* Victorian corner curls */}
          <path d="M9 17 Q9 9 17 9 M11 15 Q11 11 15 11" fill="none" stroke={pal.stroke} strokeWidth="1.1" strokeOpacity="0.85" />
          <path d="M71 17 Q71 9 63 9 M69 15 Q69 11 65 11" fill="none" stroke={pal.stroke} strokeWidth="1.1" strokeOpacity="0.85" />
          <path d="M9 95 Q9 103 17 103 M11 97 Q11 101 15 101" fill="none" stroke={pal.stroke} strokeWidth="1.1" strokeOpacity="0.85" />
          <path d="M71 95 Q71 103 63 103 M69 97 Q69 101 65 101" fill="none" stroke={pal.stroke} strokeWidth="1.1" strokeOpacity="0.85" />

          {/* Central Gold Spade-Compass Rosette Medallion */}
          <circle cx="40" cy="56" r="15.5" fill={pal.medallionBg} stroke={pal.stroke} strokeWidth="1.2" />
          <circle cx="40" cy="56" r="12" fill="none" stroke={pal.stroke} strokeWidth="0.8" strokeOpacity="0.75" strokeDasharray="2 1.6" />
          {/* 4 compass needles */}
          <path d="M40 36 L42 42 L40 41 L38 42 Z" fill={pal.stroke} />
          <path d="M40 76 L42 70 L40 71 L38 70 Z" fill={pal.stroke} />
          <path d="M20 56 L26 54 L25 56 L26 58 Z" fill={pal.stroke} />
          <path d="M60 56 L54 54 L55 56 L54 58 Z" fill={pal.stroke} />
          {/* Center gilded spade */}
          <path
            d="M40 46.5 C36.5 52 33 54 33 57.5 C33 60.5 35.5 62 38 61.2 C38.8 60.9 39.3 60.4 39.6 59.8 C39.4 62 38.4 63.5 37 64.5 L43 64.5 C41.6 63.5 40.6 62 40.4 59.8 C40.7 60.4 41.2 60.9 42 61.2 C44.5 62 47 60.5 47 57.5 C47 54 43.5 52 40 46.5 Z"
            fill={pal.stroke}
          />
        </svg>
      </div>
    );
  }

  const rank = card[0] === 'T' ? '10' : card[0];
  const suit = SUIT_SYMBOLS[card[1]] ?? { symbol: '?', red: false };
  const isTen = rank === '10';

  const rankSizeClass =
    size === 'lg'
      ? isTen
        ? 'text-[15px] sm:text-[22px] md:text-[26px]'
        : 'text-[17px] sm:text-[26px] md:text-[30px]'
      : size === 'md'
        ? isTen
          ? 'text-[18px]'
          : 'text-[22px]'
        : size === 'xs'
          ? isTen
            ? 'text-[10px]'
            : 'text-[11px]'
          : isTen
            ? 'text-[13px]'
            : 'text-[15px]';

  const cornerSuitClass =
    size === 'lg'
      ? 'text-[11px] sm:text-base md:text-lg'
      : size === 'md'
        ? 'text-sm'
        : size === 'xs'
          ? 'text-[9px]'
          : 'text-[11px]';

  const jumboSuitClass =
    size === 'lg'
      ? 'text-[24px] sm:text-[40px] md:text-[46px]'
      : size === 'md'
        ? 'text-[32px]'
        : size === 'xs'
          ? 'text-[15px]'
          : 'text-[22px]';

  return (
    <div
      className={`${dims} ivory-card-stock relative overflow-hidden select-none transition-all duration-300 ${
        suit.red ? 'text-[#b31b2c]' : 'text-[#141210]'
      } ${folded ? 'opacity-45 sepia-[.45] brightness-75' : dimmed ? 'opacity-50 brightness-75' : ''} ${
        highlight
          ? '-translate-y-1.5 ring-2 ring-[#f3d999] border border-[#f3d999] shadow-[0_0_24px_rgba(232,201,126,0.75)]'
          : 'border border-[#d9ceb8]'
      }`}
    >
      {/* Jumbo Top-Left Index (Rank + Suit) */}
      <div
        className={`absolute flex flex-col items-center leading-none ${
          size === 'xs'
            ? 'left-0.5 top-0.5'
            : size === 'sm'
              ? 'left-1 top-1'
              : 'left-1 top-1 sm:left-1.5 sm:top-1.5'
        }`}
      >
        <span className={`${rankSizeClass} font-extrabold leading-[0.9] tracking-tighter`}>
          {rank}
        </span>
        <span className={`${cornerSuitClass} mt-0.5 leading-none`}>{suit.symbol}</span>
      </div>

      {/* Jumbo Bottom-Right Suit Pip */}
      <div
        className={`absolute leading-none ${
          size === 'xs'
            ? 'bottom-0.5 right-0.5'
            : size === 'sm'
              ? 'bottom-0.5 right-1'
              : 'bottom-0.5 right-1 sm:bottom-1 sm:right-1.5'
        } ${jumboSuitClass}`}
      >
        {suit.symbol}
      </div>
    </div>
  );
}
