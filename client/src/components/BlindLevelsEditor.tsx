import { Plus, Trash2 } from 'lucide-react';
import { INPUT_LIMITS, sanitizeDigitsOnly, type BlindLevel } from '@pokerosan/shared';

interface BlindLevelsEditorProps {
  levels: BlindLevel[];
  onChange: (levels: BlindLevel[]) => void;
}

export function BlindLevelsEditor({ levels, onChange }: BlindLevelsEditorProps) {
  const addLevel = () => {
    if (levels.length >= 10) return;
    const last = levels[levels.length - 1] ?? { smallBlind: 10, bigBlind: 20, durationMinutes: 10 };
    const nextSb = Math.min(INPUT_LIMITS.MAX_BLIND, Math.max(1, Math.trunc(last.smallBlind) * 2));
    const nextBb = Math.min(INPUT_LIMITS.MAX_BLIND, Math.max(2, Math.trunc(last.bigBlind) * 2));
    onChange([
      ...levels.map((l, idx) =>
        idx === levels.length - 1 && l.durationMinutes === 0
          ? { ...l, durationMinutes: 10 }
          : l
      ),
      { smallBlind: nextSb, bigBlind: nextBb, durationMinutes: 10 },
    ]);
  };

  const removeLevel = (index: number) => {
    if (levels.length <= 1) return;
    onChange(levels.filter((_, i) => i !== index));
  };

  const updateLevel = (index: number, patch: Partial<BlindLevel>) => {
    onChange(levels.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[var(--text-secondary)]">
          Blind Levels ({levels.length}/10)
        </span>
        {levels.length < 10 && (
          <button
            type="button"
            onClick={addLevel}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent-border)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Level
          </button>
        )}
      </div>

      <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
        {levels.map((lvl, idx) => {
          const isLast = idx === levels.length - 1;
          return (
            <div
              key={idx}
              className="grid grid-cols-[52px_1fr_1fr_1fr_32px] items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
            >
              <span className="font-bold text-[var(--accent-text)]">Lv {idx + 1}</span>
              <label className="flex flex-col text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                SB
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={8}
                  value={lvl.smallBlind > 0 ? String(lvl.smallBlind) : ''}
                  onChange={(e) => {
                    const digits = sanitizeDigitsOnly(e.target.value, 8);
                    updateLevel(idx, {
                      smallBlind: digits === '' ? 0 : Number.parseInt(digits, 10),
                    });
                  }}
                  className="no-spinner tabular-nums-club mt-0.5 w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-input)] px-2 py-1 text-sm font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </label>
              <label className="flex flex-col text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                BB
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={8}
                  value={lvl.bigBlind > 0 ? String(lvl.bigBlind) : ''}
                  onChange={(e) => {
                    const digits = sanitizeDigitsOnly(e.target.value, 8);
                    updateLevel(idx, {
                      bigBlind: digits === '' ? 0 : Number.parseInt(digits, 10),
                    });
                  }}
                  className="no-spinner tabular-nums-club mt-0.5 w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-input)] px-2 py-1 text-sm font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </label>
              <label className="flex flex-col text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {isLast ? 'Final' : 'Min'}
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={4}
                  disabled={isLast}
                  value={isLast ? '0' : String(lvl.durationMinutes)}
                  onChange={(e) => {
                    const digits = sanitizeDigitsOnly(e.target.value, 4);
                    updateLevel(idx, {
                      durationMinutes: digits === '' ? 0 : Number.parseInt(digits, 10),
                    });
                  }}
                  className="no-spinner tabular-nums-club mt-0.5 w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-input)] px-2 py-1 text-sm font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent)] disabled:opacity-40"
                />
              </label>
              <button
                type="button"
                disabled={levels.length <= 1}
                onClick={() => removeLevel(idx)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-text)] disabled:opacity-25 cursor-pointer"
                title="Remove level"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
