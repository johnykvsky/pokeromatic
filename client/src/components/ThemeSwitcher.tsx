import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemeMode } from '../hooks/useTheme';

interface ThemeSwitcherProps {
  compact?: boolean;
  className?: string;
}

const OPTIONS: { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'auto', label: 'Auto', icon: Monitor },
  { mode: 'dark', label: 'Dark', icon: Moon },
];

export function ThemeSwitcher({ compact = false, className = '' }: ThemeSwitcherProps) {
  const { mode, setThemeMode } = useTheme();

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className={`inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-0.5 ${className}`}
    >
      {OPTIONS.map(({ mode: optMode, label, icon: Icon }) => {
        const active = mode === optMode;
        return (
          <button
            key={optMode}
            type="button"
            role="radio"
            aria-checked={active}
            title={`${label} theme`}
            onClick={() => setThemeMode(optMode)}
            className={`inline-flex items-center gap-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
              compact ? 'px-1.5 py-1' : 'px-2 py-1'
            } ${
              active
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            {!compact && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
