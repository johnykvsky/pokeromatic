import { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import { INPUT_LIMITS } from '@pokerosan/shared';
import { ThemeSwitcher } from './ThemeSwitcher';

interface PasswordGatePageProps {
  inviteRoomCode: string | null;
  onAuthenticated: () => void;
}

export function PasswordGatePage({ inviteRoomCode, onAuthenticated }: PasswordGatePageProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = password.trim();
    if (!trimmed) {
      setError('Please enter the club password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ password: trimmed }),
      });

      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? 'Incorrect club password.');
        setSubmitting(false);
        return;
      }

      onAuthenticated();
    } catch {
      setError('Unable to reach the card room server. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="app-canvas flex min-h-dvh items-center justify-center p-4">
      <div className="relative w-full max-w-md rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-[var(--shadow-card)]">
        <div className="mb-5 flex justify-end">
          <ThemeSwitcher compact />
        </div>

        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] text-2xl text-[var(--accent)]">
            ♠
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Pokerosan
          </h1>
          <p className="mt-1 text-xs font-medium text-[var(--text-secondary)]">
            Private Card Room · Members Only
          </p>

          {inviteRoomCode && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] px-3.5 py-1.5 text-xs text-[var(--text-secondary)]">
              <KeyRound className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Invited to table</span>
              <span className="font-mono-code font-bold tracking-[0.18em] text-[var(--text-primary)]">
                {inviteRoomCode}
              </span>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="club-password"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]"
            >
              <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
              Club Password
            </label>
            <div className="relative">
              <input
                id="club-password"
                type={showPassword ? 'text' : 'password'}
                autoFocus
                autoComplete="current-password"
                maxLength={INPUT_LIMITS.MAX_PASSWORD_LENGTH}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter the shared password"
                className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-input)] pl-3.5 pr-11 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition focus:border-[var(--accent)] focus:ring-3 focus:ring-[var(--accent-soft)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] transition cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-text)]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary h-11 w-full rounded-xl text-sm font-bold transition disabled:opacity-45 cursor-pointer"
          >
            {submitting ? 'Verifying...' : 'Enter Card Room'}
          </button>

          <p className="text-center text-xs text-[var(--text-muted)]">
            Ask the table host for the password to join a game.
          </p>
        </form>
      </div>
    </div>
  );
}
