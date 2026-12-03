import { Plus, Trash2 } from 'lucide-react';
import { INPUT_LIMITS, sanitizeDigitsOnly, type BlindLevel } from '@pokeromatic/shared';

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
        <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#cbb99d]">
          Blind Levels ({levels.length}/10)
        </span>
        {levels.length < 10 && (
          <button
            type="button"
            onClick={addLevel}
            className="flex items-center gap-1 rounded-lg border border-[#d4af63]/40 bg-[#2a1f12] px-2.5 py-1 text-xs font-bold text-[#f0d590] hover:border-[#e8c97e] hover:bg-[#382917] cursor-pointer"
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
              className="grid grid-cols-[56px_1fr_1fr_1fr_32px] items-center gap-2.5 rounded-xl border border-[#d4af63]/15 bg-[#18110c] px-3 py-2 text-xs"
            >
              <span className="font-serif-club font-bold text-[#e8c97e]">Lv {idx + 1}</span>
              <label className="flex flex-col text-[10px] uppercase tracking-wider text-[#9c8c77]">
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
                  className="no-spinner tabular-nums-club mt-0.5 w-full rounded-md border border-[#d4af63]/20 bg-[#231912] px-2 py-1 text-sm font-semibold text-[#f4ecdc] outline-none focus:border-[#e8c97e]"
                />
              </label>
              <label className="flex flex-col text-[10px] uppercase tracking-wider text-[#9c8c77]">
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
                  className="no-spinner tabular-nums-club mt-0.5 w-full rounded-md border border-[#d4af63]/20 bg-[#231912] px-2 py-1 text-sm font-semibold text-[#f4ecdc] outline-none focus:border-[#e8c97e]"
                />
              </label>
              <label className="flex flex-col text-[10px] uppercase tracking-wider text-[#9c8c77]">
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
                  className="no-spinner tabular-nums-club mt-0.5 w-full rounded-md border border-[#d4af63]/20 bg-[#231912] px-2 py-1 text-sm font-semibold text-[#f4ecdc] outline-none focus:border-[#e8c97e] disabled:opacity-35"
                />
              </label>
              <button
                type="button"
                disabled={levels.length <= 1}
                onClick={() => removeLevel(idx)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9c8c77] hover:bg-[#3a1219] hover:text-[#f5b4bc] disabled:opacity-25 cursor-pointer"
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
