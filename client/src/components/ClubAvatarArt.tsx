interface ClubAvatarArtProps {
  id: string;
  className?: string;
}

export function ClubAvatarArt({ id, className = 'h-full w-full' }: ClubAvatarArtProps) {
  switch (id) {
    case 'baron':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Top Hat */}
          <path d="M14 25 L16 10 Q24 8 32 10 L34 25 Z" fill="#18120e" stroke="#e5c578" strokeWidth="1.5" />
          <path d="M14.7 21.5 Q24 23.5 33.3 21.5" stroke="#9e1c2b" strokeWidth="3.2" fill="none" />
          <ellipse cx="24" cy="25.5" rx="15" ry="3.2" fill="#18120e" stroke="#e5c578" strokeWidth="1.5" />
          {/* Monocle & Chain */}
          <circle cx="29" cy="34.5" r="5" fill="#d4af63" fillOpacity="0.18" stroke="#e8c97e" strokeWidth="1.7" />
          <path d="M27.2 32.8 L30.2 31.8" stroke="#faf5e9" strokeWidth="1" strokeLinecap="round" opacity="0.8" />
          <path d="M33.5 36.5 Q37 40 35 44" fill="none" stroke="#d4af63" strokeWidth="1.1" strokeDasharray="1.8 1.4" />
          {/* Mustache */}
          <path d="M15 36 Q19.5 33 24 35.5 Q20 38.5 15 36 Z" fill="#f2e6cf" />
        </svg>
      );

    case 'whisky':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Crystal Rocks Glass */}
          <path d="M13 14 L15.5 37 Q24 39.5 32.5 37 L35 14 Z" fill="#faf5e9" fillOpacity="0.1" stroke="#e8c97e" strokeWidth="1.6" />
          {/* Amber Single Malt */}
          <path d="M14.6 24 L15.7 35 Q24 37.2 32.3 35 L33.4 24 Q24 25.8 14.6 24 Z" fill="#c9721b" />
          <ellipse cx="24" cy="24" rx="9.4" ry="2.2" fill="#e59a38" />
          {/* Ice Cube */}
          <rect x="19" y="21.5" width="9.5" height="8.5" rx="1.5" transform="rotate(-12 23.5 25.5)" fill="#fdf6e7" fillOpacity="0.52" stroke="#fff7e6" strokeWidth="1" />
          {/* Heavy Glass Base */}
          <path d="M15.4 35 L15.8 38 Q24 40.5 32.2 38 L32.6 35 Q24 37.3 15.4 35 Z" fill="#e8c97e" fillOpacity="0.4" />
          <ellipse cx="24" cy="14" rx="11" ry="2.4" fill="none" stroke="#f4e3b8" strokeWidth="1.3" />
        </svg>
      );

    case 'cigar':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Smoke curls */}
          <path d="M35 19 Q38 14 34 10 Q31 7 35 4" fill="none" stroke="#e9dfd0" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M38.5 18 Q42 14 39 10" fill="none" stroke="#e9dfd0" strokeOpacity="0.38" strokeWidth="1.2" strokeLinecap="round" />
          {/* Hand-rolled Cigar */}
          <g transform="rotate(-32 24 26)">
            <rect x="8" y="22.5" width="29" height="7.5" rx="3.2" fill="#6b3b20" stroke="#361a0c" strokeWidth="1.2" />
            <rect x="8" y="23.5" width="29" height="2" rx="1" fill="#8b4f2b" opacity="0.65" />
            {/* Gold & Crimson Cigar Band */}
            <rect x="16" y="22.3" width="6.5" height="7.9" fill="#9e1c2b" stroke="#e8c97e" strokeWidth="1.2" />
            <circle cx="19.25" cy="26.25" r="1.6" fill="#e8c97e" />
            {/* Ash & Glowing Ember */}
            <path d="M35.5 22.7 L38.5 23 Q40 26.2 38.5 29.5 L35.5 29.8 Z" fill="#a8a29e" />
            <path d="M34.5 22.8 L36 22.8 L36 29.7 L34.5 29.7 Z" fill="#ef4444" />
          </g>
        </svg>
      );

    case 'ace':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M24 9 C18 18 11 22 11 28 C11 33 15.5 36 20 34.5 C21.5 34 22.5 33 23.2 32 C22.8 35.5 21 38 18.5 39.5 L29.5 39.5 C27 38 25.2 35.5 24.8 32 C25.5 33 26.5 34 28 34.5 C32.5 36 37 33 37 28 C37 22 30 18 24 9 Z"
            fill="#e5c578"
            stroke="#fff3cf"
            strokeWidth="1.1"
          />
          <text x="24" y="29" textAnchor="middle" fill="#17120e" fontSize="11" fontWeight="800" fontFamily="Georgia, serif">
            A
          </text>
        </svg>
      );

    case 'duchess':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Art-Deco Pearl Tiara / Diamond */}
          <path d="M12 31 Q24 17 36 31" fill="none" stroke="#e8c97e" strokeWidth="1.8" />
          <path d="M24 10 L29 20 L24 27 L19 20 Z" fill="#f5e6c8" stroke="#d4af63" strokeWidth="1.4" />
          <path d="M16 17 L19.5 24 L15.5 28 L12.5 23 Z" fill="#d4af63" fillOpacity="0.7" />
          <path d="M32 17 L35.5 23 L32.5 28 L28.5 24 Z" fill="#d4af63" fillOpacity="0.7" />
          {/* Pearl Necklace Arc */}
          <circle cx="15" cy="34" r="2" fill="#faf5e9" />
          <circle cx="19.5" cy="36.2" r="2.2" fill="#faf5e9" />
          <circle cx="24" cy="37" r="2.5" fill="#faf5e9" />
          <circle cx="28.5" cy="36.2" r="2.2" fill="#faf5e9" />
          <circle cx="33" cy="34" r="2" fill="#faf5e9" />
        </svg>
      );

    case 'fox':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Geometric Dapper Fox */}
          <path d="M12 12 L19 18 L29 18 L36 12 L34 26 L24 35 L14 26 Z" fill="#c96b2b" stroke="#f0d394" strokeWidth="1.3" />
          <path d="M14 26 L24 35 L19 25 Z" fill="#faf5e9" />
          <path d="M34 26 L24 35 L29 25 Z" fill="#faf5e9" />
          <circle cx="19.5" cy="23.5" r="1.4" fill="#18120e" />
          <circle cx="28.5" cy="23.5" r="1.4" fill="#18120e" />
          <circle cx="24" cy="34.5" r="2" fill="#18120e" />
          {/* Burgundy Bowtie */}
          <path d="M18 39 L24 37.2 L24 41.2 Z" fill="#9e1c2b" stroke="#e8c97e" strokeWidth="0.7" />
          <path d="M30 39 L24 37.2 L24 41.2 Z" fill="#9e1c2b" stroke="#e8c97e" strokeWidth="0.7" />
          <circle cx="24" cy="39.2" r="1.3" fill="#e8c97e" />
        </svg>
      );

    case 'watch':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Pocket Watch Ring & Crown */}
          <circle cx="24" cy="10" r="3.2" fill="none" stroke="#e8c97e" strokeWidth="1.6" />
          <rect x="21.5" y="13" width="5" height="3" rx="0.8" fill="#d4af63" />
          {/* Case & Dial */}
          <circle cx="24" cy="28" r="13" fill="#1a1410" stroke="#e8c97e" strokeWidth="2.2" />
          <circle cx="24" cy="28" r="10.2" fill="#faf5e9" />
          <circle cx="24" cy="28" r="8.6" fill="none" stroke="#c8a45c" strokeWidth="0.7" strokeDasharray="1.5 2.5" />
          {/* Hands */}
          <line x1="24" y1="28" x2="24" y2="21" stroke="#18120e" strokeWidth="1.7" strokeLinecap="round" />
          <line x1="24" y1="28" x2="29.5" y2="29.5" stroke="#9e1c2b" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="24" cy="28" r="1.5" fill="#18120e" />
        </svg>
      );

    case 'lion':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Heraldic Mane */}
          <path
            d="M24 8 L28 12 L34 11 L35 17 L40 21 L37 27 L39 33 L33 36 L30 41 L24 39 L18 41 L15 36 L9 33 L11 27 L8 21 L13 17 L14 11 L20 12 Z"
            fill="#b88832"
            stroke="#f5dc99"
            strokeWidth="1.2"
          />
          {/* Face */}
          <path d="M16 20 Q24 15 32 20 L30 31 L24 35 L18 31 Z" fill="#ebd08b" />
          <circle cx="20.5" cy="23.5" r="1.4" fill="#1b120b" />
          <circle cx="27.5" cy="23.5" r="1.4" fill="#1b120b" />
          <path d="M22 27.5 L26 27.5 L24 30 Z" fill="#1b120b" />
        </svg>
      );

    case 'owl':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M14 13 L20 18 Q24 16 28 18 L34 13 L35 28 Q35 38 24 39 Q13 38 13 28 Z" fill="#7c5d3b" stroke="#e8c97e" strokeWidth="1.4" />
          {/* Brass Spectacles */}
          <circle cx="19" cy="24.5" r="4.8" fill="#faf5e9" stroke="#e8c97e" strokeWidth="1.8" />
          <circle cx="29" cy="24.5" r="4.8" fill="#faf5e9" stroke="#e8c97e" strokeWidth="1.8" />
          <line x1="23.8" y1="24.5" x2="24.2" y2="24.5" stroke="#e8c97e" strokeWidth="1.8" />
          <circle cx="19" cy="24.5" r="2" fill="#18120e" />
          <circle cx="29" cy="24.5" r="2" fill="#18120e" />
          {/* Beak */}
          <path d="M22 29 L26 29 L24 33 Z" fill="#e8c97e" />
        </svg>
      );

    case 'stag':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Royal Antlers */}
          <path d="M21 21 Q15 16 11 10 M15 16 L17 11 M13 13 L9 14" fill="none" stroke="#e8c97e" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M27 21 Q33 16 37 10 M33 16 L31 11 M35 13 L39 14" fill="none" stroke="#e8c97e" strokeWidth="1.8" strokeLinecap="round" />
          {/* Stag Head */}
          <path d="M18 22 L24 19 L30 22 L28 33 L24 39 L20 33 Z" fill="#d4af63" stroke="#fff2cc" strokeWidth="1.1" />
          <path d="M15 21 L19 23 L17 26 Z" fill="#d4af63" />
          <path d="M33 21 L29 23 L31 26 Z" fill="#d4af63" />
          <circle cx="24" cy="36.5" r="1.6" fill="#1a120a" />
        </svg>
      );

    case 'crown':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M10 33 L13 17 L20 24 L24 13 L28 24 L35 17 L38 33 Z" fill="#e5c578" stroke="#fff3cf" strokeWidth="1.3" strokeLinejoin="round" />
          <rect x="11" y="33" width="26" height="4.5" rx="1.5" fill="#9e1c2b" stroke="#e8c97e" strokeWidth="1.2" />
          <circle cx="24" cy="12" r="2" fill="#faf5e9" />
          <circle cx="13" cy="16" r="1.6" fill="#faf5e9" />
          <circle cx="35" cy="16" r="1.6" fill="#faf5e9" />
          <circle cx="24" cy="28" r="2.2" fill="#9e1c2b" />
        </svg>
      );

    case 'bowtie':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Tuxedo Lapels */}
          <path d="M12 11 L24 27 L36 11 L39 38 L9 38 Z" fill="#141110" stroke="#d4af63" strokeOpacity="0.4" strokeWidth="1" />
          <path d="M16 11 L24 26 L32 11 Z" fill="#faf5e9" />
          {/* Burgundy Velvet Bowtie */}
          <path d="M14 21.5 L24 25 L14 29.5 Q12.5 25.5 14 21.5 Z" fill="#9e1c2b" stroke="#e8c97e" strokeWidth="1.1" />
          <path d="M34 21.5 L24 25 L34 29.5 Q35.5 25.5 34 21.5 Z" fill="#9e1c2b" stroke="#e8c97e" strokeWidth="1.1" />
          <rect x="22" y="23" width="4" height="5" rx="1.2" fill="#b82336" stroke="#e8c97e" strokeWidth="1" />
          <circle cx="24" cy="33" r="1.3" fill="#e8c97e" />
        </svg>
      );

    case 'compass':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="15" fill="none" stroke="#e8c97e" strokeWidth="1.6" />
          <circle cx="24" cy="24" r="11.5" fill="none" stroke="#d4af63" strokeOpacity="0.45" strokeWidth="0.9" strokeDasharray="2 2" />
          <path d="M24 7 L27.5 20.5 L41 24 L27.5 27.5 L24 41 L20.5 27.5 L7 24 L20.5 20.5 Z" fill="#e5c578" stroke="#18120e" strokeWidth="0.8" />
          <path d="M24 7 L27.5 20.5 L24 24 Z" fill="#9e1c2b" />
          <circle cx="24" cy="24" r="2.6" fill="#18120e" stroke="#faf5e9" strokeWidth="1" />
        </svg>
      );

    case 'chess':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Staunton Chess King */}
          <line x1="24" y1="8" x2="24" y2="15" stroke="#e8c97e" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="20.5" y1="11" x2="27.5" y2="11" stroke="#e8c97e" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M18 16 Q24 13.5 30 16 L28 22 L20 22 Z" fill="#faf5e9" stroke="#d4af63" strokeWidth="1.3" />
          <path d="M19.5 22 L28.5 22 L31 34 L17 34 Z" fill="#f0e4cc" stroke="#d4af63" strokeWidth="1.3" />
          <rect x="14" y="34" width="20" height="4.5" rx="1.8" fill="#e5c578" stroke="#7c5d22" strokeWidth="1" />
        </svg>
      );

    case 'bordeaux':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Crystal Wine Goblet */}
          <path d="M16 10 L32 10 L33 21 Q33 29.5 24 29.5 Q15 29.5 15 21 Z" fill="#faf5e9" fillOpacity="0.12" stroke="#e8c97e" strokeWidth="1.5" />
          {/* Deep Bordeaux Claret */}
          <path d="M15.6 19.5 Q24 21.5 32.4 19.5 L32.5 21.2 Q32.3 28.8 24 28.8 Q15.7 28.8 15.5 21.2 Z" fill="#8f1424" />
          <ellipse cx="24" cy="19.5" rx="8.4" ry="1.8" fill="#b31d30" />
          {/* Stem & Base */}
          <line x1="24" y1="29.5" x2="24" y2="38.5" stroke="#e8c97e" strokeWidth="2" />
          <ellipse cx="24" cy="39" rx="7.5" ry="2" fill="#e8c97e" fillOpacity="0.7" />
        </svg>
      );

    case 'chips':
    default:
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Stacked Casino Clay Chips */}
          <circle cx="20" cy="28" r="11" fill="#9e1c2b" stroke="#faf5e9" strokeWidth="2.2" strokeDasharray="4 3" />
          <circle cx="20" cy="28" r="6.5" fill="#7c1420" stroke="#e8c97e" strokeWidth="1.1" />
          <circle cx="29" cy="20" r="11" fill="#163254" stroke="#faf5e9" strokeWidth="2.2" strokeDasharray="4 3" />
          <circle cx="29" cy="20" r="6.5" fill="#0f233c" stroke="#e8c97e" strokeWidth="1.2" />
          <path d="M29 15.5 L32 20 L29 24.5 L26 20 Z" fill="#e8c97e" />
        </svg>
      );
  }
}
