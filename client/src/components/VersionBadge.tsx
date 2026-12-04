import { APP_VERSION } from '../lib/version';

interface VersionBadgeProps {
  className?: string;
}

export function VersionBadge({ className = '' }: VersionBadgeProps) {
  return (
    <span
      aria-label={`App version ${APP_VERSION}`}
      className={`pointer-events-none select-none font-mono-code text-[10px] tracking-wider text-[var(--text-muted)] ${className}`}
    >
      v{APP_VERSION}
    </span>
  );
}
