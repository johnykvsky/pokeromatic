import type { Card, CardBackTheme } from '@pokerosan/shared';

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

const BACK_PALETTES: Record<CardBackTheme, { bg: string; border: string; accent: string }> = {
  navy: {
    bg: '#203247',
    border: 'rgba(255, 255, 255, 0.36)',
    accent: 'rgba(255, 255, 255, 0.55)',
  },
  burgundy: {
    bg: '#5c202c',
    border: 'rgba(255, 255, 255, 0.34)',
    accent: 'rgba(255, 255, 255, 0.55)',
  },
  obsidian: {
    bg: '#252c36',
    border: 'rgba(255, 255, 255, 0.3)',
    accent: 'rgba(255, 255, 255, 0.5)',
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
      ? 'h-[38px] w-[27px] rounded-[5px]'
      : size === 'sm'
        ? 'h-[54px] w-[38px] rounded-[6px]'
        : size === 'lg'
          ? 'h-[60px] w-[42px] sm:h-24 sm:w-[68px] rounded-[7px] sm:rounded-[9px]'
          : 'h-[76px] w-[54px] rounded-[8px]';

  if (!card) {
    const pal = BACK_PALETTES[backTheme] ?? BACK_PALETTES.navy;
    return (
      <div
        className={`${dims} card-stock relative flex items-center justify-center border border-[var(--card-border)] p-[3px] select-none`}
      >
        <div
          className="flex h-full w-full items-center justify-center rounded-[4px]"
          style={{
            backgroundColor: pal.bg,
            border: `1px solid ${pal.border}`,
            backgroundImage:
              'repeating-linear-gradient(45deg, transparent, transparent 5px, rgba(255,255,255,0.06) 5px, rgba(255,255,255,0.06) 6px), repeating-linear-gradient(-45deg, transparent, transparent 5px, rgba(255,255,255,0.06) 5px, rgba(255,255,255,0.06) 6px)',
            color: pal.accent,
          }}
        >
          <span className={size === 'xs' ? 'text-[9px]' : 'text-[13px]'}>♠</span>
        </div>
      </div>
    );
  }

  const rank = card[0] === 'T' ? '10' : card[0];
  const suit = SUIT_SYMBOLS[card[1]] ?? { symbol: '?', red: false };
  const isTen = rank === '10';

  const rankSizeClass =
    size === 'lg'
      ? isTen
        ? 'text-[14px] sm:text-[21px]'
        : 'text-[16px] sm:text-[24px]'
      : size === 'md'
        ? isTen
          ? 'text-[16px]'
          : 'text-[19px]'
        : size === 'xs'
          ? isTen
            ? 'text-[10px]'
            : 'text-[11px]'
          : isTen
            ? 'text-[12px]'
            : 'text-[14px]';

  const cornerSuitClass =
    size === 'lg'
      ? 'text-[11px] sm:text-[15px]'
      : size === 'md'
        ? 'text-[12px]'
        : size === 'xs'
          ? 'text-[9px]'
          : 'text-[10px]';

  const jumboSuitClass =
    size === 'lg'
      ? 'text-[22px] sm:text-[38px]'
      : size === 'md'
        ? 'text-[29px]'
        : size === 'xs'
          ? 'text-[14px]'
          : 'text-[20px]';

  return (
    <div
      className={`${dims} ${
        folded ? 'card-stock-folded' : 'card-stock'
      } relative overflow-hidden select-none transition-all duration-200 ${
        folded
          ? suit.red
            ? 'text-[#9e4f58]'
            : 'text-[#525d66]'
          : suit.red
            ? 'text-[#dc2626]'
            : 'text-[#161d26]'
      } ${!folded && dimmed ? 'opacity-45' : ''} ${
        highlight
          ? '-translate-y-1.5 border-[#f5b942] ring-2 ring-[#f5b942] shadow-[0_10px_24px_rgba(245,185,66,0.34)]'
          : folded
            ? 'border border-[var(--card-folded-border)]'
            : 'border border-[var(--card-border)]'
      }`}
    >
      {/* Top-Left Index */}
      <div
        className={`absolute flex flex-col items-center leading-none ${
          size === 'xs'
            ? 'left-0.5 top-0.5'
            : size === 'sm'
              ? 'left-1 top-0.5'
              : 'left-1 top-1 sm:left-1.5 sm:top-1'
        }`}
      >
        <span className={`${rankSizeClass} font-extrabold leading-[0.92] tracking-tight`}>
          {rank}
        </span>
        <span className={`${cornerSuitClass} mt-0.5 leading-none`}>{suit.symbol}</span>
      </div>

      {/* Bottom-Right Suit Pip */}
      <div
        className={`absolute leading-[0.85] ${
          size === 'xs'
            ? 'bottom-0.5 right-0.5'
            : size === 'sm'
              ? 'bottom-0.5 right-1'
              : 'bottom-1 right-1.5'
        } ${jumboSuitClass}`}
      >
        {suit.symbol}
      </div>
    </div>
  );
}
