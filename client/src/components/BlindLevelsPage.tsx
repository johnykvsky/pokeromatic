import { useState } from 'react';
import { ArrowLeft, RotateCcw, Save } from 'lucide-react';
import {
  DEFAULT_BLIND_LEVELS,
  INPUT_LIMITS,
  parseStrictInt,
  type BlindLevel,
} from '@pokeromatic/shared';
import { BlindLevelsEditor } from './BlindLevelsEditor';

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
    <div className="lounge-bg flex min-h-screen items-center justify-center p-4">
      <div className="relative w-full max-w-2xl rounded-2xl border border-[#d4af63]/35 bg-gradient-to-b from-[#1b130e]/95 to-[#120c09]/95 p-6 sm:p-8 shadow-[0_28px_70px_rgba(0,0,0,0.85)]">
        <div className="pointer-events-none absolute inset-2.5 rounded-xl border border-[#d4af63]/12" />

        <div className="relative mb-5 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 rounded-lg border border-[#d4af63]/25 bg-[#16100c] px-3 py-1.5 text-xs font-semibold text-[#e6d7bd] hover:border-[#d4af63]/60 hover:bg-[#221912] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <h1 className="font-serif-club text-xl font-bold tracking-wide text-[#f3d999]">
            Tournament Blind Schedule
          </h1>
          <button
            type="button"
            onClick={() => setLevels(DEFAULT_BLIND_LEVELS.map((l) => ({ ...l })))}
            title="Reset to defaults"
            className="flex items-center gap-1 rounded-lg border border-[#d4af63]/25 bg-[#16100c] px-2.5 py-1.5 text-xs text-[#cbb99d] hover:border-[#d4af63]/60 hover:bg-[#221912] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <p className="relative mb-4 text-xs text-[#a89882]">
          Configure up to 10 blind levels. Saved levels persist on the server and load automatically
          every time you restart Pokeromatic.
        </p>

        <div className="relative rounded-xl border border-[#d4af63]/20 bg-[#100b08]/85 p-4">
          <BlindLevelsEditor
            levels={levels}
            onChange={(next) => {
              setLevels(next);
              setError(null);
            }}
          />
        </div>

        {error && (
          <div className="relative mt-3 rounded-lg border border-[#9e1c2b]/60 bg-[#3a1018]/80 px-3 py-2 text-xs text-[#f7c8ce]">
            {error}
          </div>
        )}

        <div className="relative mt-5 flex items-center justify-end gap-3">
          {savedMsg && (
            <span className="text-xs font-semibold text-[#9ae6b4]">Saved to server!</span>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="btn-brass flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-extrabold tracking-wide uppercase disabled:opacity-45 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Blind Levels'}
          </button>
        </div>
      </div>
    </div>
  );
}
