interface ClubAvatarArtProps {
  id: string;
  className?: string;
}

export function ClubAvatarArt({ id, className = 'h-full w-full' }: ClubAvatarArtProps) {
  switch (id) {
    case 'baron':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M14 25 L16 10 Q24 8 32 10 L34 25 Z" fill="#24303e" stroke="#b9872b" strokeWidth="1.5" />
          <path d="M14.7 21.5 Q24 23.5 33.3 21.5" stroke="#c43343" strokeWidth="3.2" fill="none" />
          <ellipse cx="24" cy="25.5" rx="15" ry="3.2" fill="#24303e" stroke="#b9872b" strokeWidth="1.5" />
          <circle cx="29" cy="34.5" r="4.8" fill="#d9a441" fillOpacity="0.2" stroke="#b9872b" strokeWidth="1.7" />
          <path d="M15 36 Q19.5 33 24 35.5 Q20 38.5 15 36 Z" fill="#64748b" />
        </svg>
      );

    case 'whisky':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M13 14 L15.5 37 Q24 39.5 32.5 37 L35 14 Z" fill="#94a3b8" fillOpacity="0.18" stroke="#b9872b" strokeWidth="1.6" />
          <path d="M14.6 24 L15.7 35 Q24 37.2 32.3 35 L33.4 24 Q24 25.8 14.6 24 Z" fill="#d97724" />
          <ellipse cx="24" cy="24" rx="9.4" ry="2.2" fill="#f09c42" />
          <rect x="19" y="21.5" width="9" height="8" rx="1.5" transform="rotate(-12 23.5 25.5)" fill="#ffffff" fillOpacity="0.68" stroke="#ffffff" strokeWidth="1" />
        </svg>
      );

    case 'cigar':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M35 19 Q38 14 34 10 Q31 7 35 4" fill="none" stroke="#94a3b8" strokeOpacity="0.75" strokeWidth="1.6" strokeLinecap="round" />
          <g transform="rotate(-32 24 26)">
            <rect x="8" y="22.5" width="29" height="7.5" rx="3.2" fill="#7c4728" stroke="#452411" strokeWidth="1.1" />
            <rect x="16" y="22.3" width="6.5" height="7.9" fill="#c43343" stroke="#e5b85c" strokeWidth="1.1" />
            <path d="M35.5 22.7 L38.5 23 Q40 26.2 38.5 29.5 L35.5 29.8 Z" fill="#94a3b8" />
            <path d="M34.5 22.8 L36 22.8 L36 29.7 L34.5 29.7 Z" fill="#ef4444" />
          </g>
        </svg>
      );

    case 'ace':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M24 9 C18 18 11 22 11 28 C11 33 15.5 36 20 34.5 C21.5 34 22.5 33 23.2 32 C22.8 35.5 21 38 18.5 39.5 L29.5 39.5 C27 38 25.2 35.5 24.8 32 C25.5 33 26.5 34 28 34.5 C32.5 36 37 33 37 28 C37 22 30 18 24 9 Z"
            fill="#1e293b"
            stroke="#64748b"
            strokeWidth="1"
          />
          <text x="24" y="29" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">
            A
          </text>
        </svg>
      );

    case 'duchess':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M12 31 Q24 17 36 31" fill="none" stroke="#c99432" strokeWidth="1.8" />
          <path d="M24 10 L29 20 L24 27 L19 20 Z" fill="#60a5fa" stroke="#2563eb" strokeWidth="1.2" />
          <path d="M16 17 L19.5 24 L15.5 28 L12.5 23 Z" fill="#c99432" fillOpacity="0.75" />
          <path d="M32 17 L35.5 23 L32.5 28 L28.5 24 Z" fill="#c99432" fillOpacity="0.75" />
          <circle cx="15" cy="34" r="2" fill="#94a3b8" />
          <circle cx="24" cy="37" r="2.4" fill="#94a3b8" />
          <circle cx="33" cy="34" r="2" fill="#94a3b8" />
        </svg>
      );

    case 'fox':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M12 12 L19 18 L29 18 L36 12 L34 26 L24 35 L14 26 Z" fill="#d97230" stroke="#b45309" strokeWidth="1.2" />
          <path d="M14 26 L24 35 L19 25 Z" fill="#ffffff" />
          <path d="M34 26 L24 35 L29 25 Z" fill="#ffffff" />
          <circle cx="19.5" cy="23.5" r="1.5" fill="#1e293b" />
          <circle cx="28.5" cy="23.5" r="1.5" fill="#1e293b" />
          <circle cx="24" cy="34.5" r="2" fill="#1e293b" />
          <path d="M18 39 L24 37.2 L24 41.2 Z" fill="#c43343" />
          <path d="M30 39 L24 37.2 L24 41.2 Z" fill="#c43343" />
        </svg>
      );

    case 'watch':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="24" cy="10" r="3" fill="none" stroke="#b9872b" strokeWidth="1.6" />
          <rect x="21.5" y="13" width="5" height="3" rx="0.8" fill="#b9872b" />
          <circle cx="24" cy="28" r="12.5" fill="#ffffff" stroke="#b9872b" strokeWidth="2.2" />
          <line x1="24" y1="28" x2="24" y2="21" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="24" y1="28" x2="29.5" y2="29.5" stroke="#c43343" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="24" cy="28" r="1.6" fill="#1e293b" />
        </svg>
      );

    case 'lion':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M24 8 L28 12 L34 11 L35 17 L40 21 L37 27 L39 33 L33 36 L30 41 L24 39 L18 41 L15 36 L9 33 L11 27 L8 21 L13 17 L14 11 L20 12 Z"
            fill="#c98e2d"
            stroke="#a16c17"
            strokeWidth="1.1"
          />
          <path d="M16 20 Q24 15 32 20 L30 31 L24 35 L18 31 Z" fill="#f3d693" />
          <circle cx="20.5" cy="23.5" r="1.5" fill="#1e293b" />
          <circle cx="27.5" cy="23.5" r="1.5" fill="#1e293b" />
          <path d="M22 27.5 L26 27.5 L24 30 Z" fill="#1e293b" />
        </svg>
      );

    case 'owl':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M14 13 L20 18 Q24 16 28 18 L34 13 L35 28 Q35 38 24 39 Q13 38 13 28 Z" fill="#7c5d3b" stroke="#5c4329" strokeWidth="1.2" />
          <circle cx="19" cy="24.5" r="4.6" fill="#ffffff" stroke="#c99432" strokeWidth="1.8" />
          <circle cx="29" cy="24.5" r="4.6" fill="#ffffff" stroke="#c99432" strokeWidth="1.8" />
          <circle cx="19" cy="24.5" r="2" fill="#1e293b" />
          <circle cx="29" cy="24.5" r="2" fill="#1e293b" />
          <path d="M22 29 L26 29 L24 33 Z" fill="#e5a93c" />
        </svg>
      );

    case 'stag':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M21 21 Q15 16 11 10 M15 16 L17 11 M13 13 L9 14" fill="none" stroke="#15805d" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M27 21 Q33 16 37 10 M33 16 L31 11 M35 13 L39 14" fill="none" stroke="#15805d" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M18 22 L24 19 L30 22 L28 33 L24 39 L20 33 Z" fill="#c99432" stroke="#996d1e" strokeWidth="1.1" />
          <circle cx="24" cy="36.5" r="1.6" fill="#1e293b" />
        </svg>
      );

    case 'crown':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M10 33 L13 17 L20 24 L24 13 L28 24 L35 17 L38 33 Z" fill="#e5b14c" stroke="#b88424" strokeWidth="1.2" strokeLinejoin="round" />
          <rect x="11" y="33" width="26" height="4.5" rx="1.5" fill="#c43343" />
          <circle cx="24" cy="28" r="2.2" fill="#c43343" />
        </svg>
      );

    case 'bowtie':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M12 11 L24 27 L36 11 L39 38 L9 38 Z" fill="#1e293b" />
          <path d="M16 11 L24 26 L32 11 Z" fill="#ffffff" />
          <path d="M14 21.5 L24 25 L14 29.5 Q12.5 25.5 14 21.5 Z" fill="#c43343" />
          <path d="M34 21.5 L24 25 L34 29.5 Q35.5 25.5 34 21.5 Z" fill="#c43343" />
          <rect x="22" y="23" width="4" height="5" rx="1.2" fill="#e04f5f" />
        </svg>
      );

    case 'compass':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="15" fill="none" stroke="#2563eb" strokeWidth="1.6" />
          <path d="M24 7 L27.5 20.5 L41 24 L27.5 27.5 L24 41 L20.5 27.5 L7 24 L20.5 20.5 Z" fill="#94a3b8" stroke="#1e293b" strokeWidth="0.8" />
          <path d="M24 7 L27.5 20.5 L24 24 Z" fill="#dc2626" />
          <circle cx="24" cy="24" r="2.5" fill="#1e293b" />
        </svg>
      );

    case 'chess':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <line x1="24" y1="8" x2="24" y2="15" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="20.5" y1="11" x2="27.5" y2="11" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M18 16 Q24 13.5 30 16 L28 22 L20 22 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
          <path d="M19.5 22 L28.5 22 L31 34 L17 34 Z" fill="#e2e8f0" stroke="#475569" strokeWidth="1.2" />
          <rect x="14" y="34" width="20" height="4.5" rx="1.8" fill="#15805d" />
        </svg>
      );

    case 'bordeaux':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M16 10 L32 10 L33 21 Q33 29.5 24 29.5 Q15 29.5 15 21 Z" fill="#94a3b8" fillOpacity="0.16" stroke="#64748b" strokeWidth="1.4" />
          <path d="M15.6 19.5 Q24 21.5 32.4 19.5 L32.5 21.2 Q32.3 28.8 24 28.8 Q15.7 28.8 15.5 21.2 Z" fill="#9f1239" />
          <line x1="24" y1="29.5" x2="24" y2="38.5" stroke="#64748b" strokeWidth="2" />
          <ellipse cx="24" cy="39" rx="7.5" ry="2" fill="#64748b" />
        </svg>
      );

    case 'chips':
    default:
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="20" cy="28" r="10.5" fill="#dc2626" stroke="#ffffff" strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="20" cy="28" r="6" fill="#991b1b" />
          <circle cx="29" cy="20" r="10.5" fill="#0f855f" stroke="#ffffff" strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="29" cy="20" r="6" fill="#0b5c42" />
          <path d="M29 16 L32 20 L29 24 L26 20 Z" fill="#ffffff" />
        </svg>
      );
  }
}
