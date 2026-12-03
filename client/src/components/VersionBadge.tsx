import { APP_VERSION } from '../lib/version';

interface VersionBadgeProps {
  className?: string;
}

export function VersionBadge({ className = '' }: VersionBadgeProps) {
  return (
    <span
      aria-label={`App version ${APP_VERSION}`}
      className={`pointer-events-none select-none font-mono text-[10px] tracking-wider text-[#a89882]/75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] ${className}`}
    >
      v{APP_VERSION}
    </span>
  );
}
