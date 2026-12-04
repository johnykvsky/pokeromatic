import { useState } from 'react';
import { ArrowLeft, RotateCcw, Save } from 'lucide-react';
import {
  DEFAULT_BLIND_LEVELS,
  INPUT_LIMITS,
  parseStrictInt,
  type BlindLevel,
} from '@pokerosan/shared';
import { BlindLevelsEditor } from './BlindLevelsEditor';
import { ThemeSwitcher } from './ThemeSwitcher';

interface BlindLevelsPageProps {
  initialLevels: BlindLevel[];
  onSave: (levels: BlindLevel[]) => Promise<void> | void;
  onBack: () => void;
}

export function BlindLevelsPage({ initialLevels, onSave, onBack }: BlindLevelsPageProps) {
  const [levels, setLevels] = useState<BlindLevel[]>(
    initialLevels.length > 0 ? initialLevels : DEFAULT_BLIND_LEVELS.map((l) => ({ ...l }))
  );
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setError(null);
    const cleanedLevels: BlindLevel[] = [];
    for (let i = 0; i < levels.length; i++) {
      const lvl = levels[i];
      const isLast = i === levels.length - 1;
      const sb = parseStrictInt(
        lvl.smallBlind,
        INPUT_LIMITS.MIN_SMALL_BLIND,
        INPUT_LIMITS.MAX_BLIND
      );
      if (sb === null) {
        setError(
          `Level ${i + 1}: Small blind must be a whole number between ${INPUT_LIMITS.MIN_SMALL_BLIND} and ${INPUT_LIMITS.MAX_BLIND.toLocaleString()}.`
        );
        return;
      }
      const bb = parseStrictInt(
        lvl.bigBlind,
        INPUT_LIMITS.MIN_BIG_BLIND,
        INPUT_LIMITS.MAX_BLIND
      );
      if (bb === null || bb < sb) {
        setError(
          `Level ${i + 1}: Big blind must be a whole number >= Small blind (min ${INPUT_LIMITS.MIN_BIG_BLIND}).`
        );
        return;
      }
      const duration = isLast
        ? 0
        : parseStrictInt(
            lvl.durationMinutes,
            INPUT_LIMITS.MIN_LEVEL_DURATION_MINUTES,
            INPUT_LIMITS.MAX_LEVEL_DURATION_MINUTES
          );
      if (duration === null) {
        setError(
          `Level ${i + 1}: Duration must be a whole number between ${INPUT_LIMITS.MIN_LEVEL_DURATION_MINUTES} and ${INPUT_LIMITS.MAX_LEVEL_DURATION_MINUTES} minutes.`
        );
        return;
      }
      cleanedLevels.push({ smallBlind: sb, bigBlind: bb, durationMinutes: duration });
    }

    setSaving(true);
    setSavedMsg(false);
    setLevels(cleanedLevels);
    await onSave(cleanedLevels);
    setSaving(false);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2000);
  };

  return (
    <div className="app-canvas flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7 shadow-[var(--shadow-card)]">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>

          <h1 className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
            Tournament Blind Schedule
          </h1>

          <div className="flex items-center gap-2">
            <ThemeSwitcher compact />
            <button
              type="button"
              onClick={() => setLevels(DEFAULT_BLIND_LEVELS.map((l) => ({ ...l })))}
              title="Reset to defaults"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        <p className="mb-4 text-xs text-[var(--text-secondary)]">
          Configure up to 10 blind levels. Saved levels persist on the server and load automatically
          every time you restart Pokerosan.
        </p>

        <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
          <BlindLevelsEditor
            levels={levels}
            onChange={(next) => {
              setLevels(next);
              setError(null);
            }}
          />
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-text)]">
            {error}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-3">
          {savedMsg && (
            <span className="text-xs font-semibold text-[var(--accent-text)]">Saved to server!</span>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="btn-primary flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-45 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Blind Levels'}
          </button>
        </div>
      </div>
    </div>
  );
}
