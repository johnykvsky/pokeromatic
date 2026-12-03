import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_BLIND_LEVELS,
  INPUT_LIMITS,
  toSafeInt,
  type BlindLevel,
} from '@pokeromatic/shared';

export { DEFAULT_BLIND_LEVELS };

const STORE_PATH = path.resolve(process.cwd(), 'blind-levels.json');

export function sanitizeBlindLevels(levels: unknown): BlindLevel[] {
  if (!Array.isArray(levels) || levels.length === 0) {
    return DEFAULT_BLIND_LEVELS.map((l) => ({ ...l }));
  }
  return levels.slice(0, 10).map((raw) => {
    const item = raw && typeof raw === 'object' ? (raw as Partial<BlindLevel>) : {};
    const smallBlind = toSafeInt(
      item.smallBlind,
      10,
      INPUT_LIMITS.MIN_SMALL_BLIND,
      INPUT_LIMITS.MAX_BLIND
    );
    const bigBlind = Math.max(
      smallBlind,
      toSafeInt(
        item.bigBlind,
        Math.max(20, smallBlind * 2),
        INPUT_LIMITS.MIN_BIG_BLIND,
        INPUT_LIMITS.MAX_BLIND
      )
    );
    const durationMinutes = toSafeInt(
      item.durationMinutes,
      0,
      INPUT_LIMITS.MIN_LEVEL_DURATION_MINUTES,
      INPUT_LIMITS.MAX_LEVEL_DURATION_MINUTES
    );
    return { smallBlind, bigBlind, durationMinutes };
  });
}

export function loadSavedBlindLevels(): BlindLevel[] {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return DEFAULT_BLIND_LEVELS.map((l) => ({ ...l }));
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return sanitizeBlindLevels(parsed);
  } catch {
    return DEFAULT_BLIND_LEVELS.map((l) => ({ ...l }));
  }
}

export function saveBlindLevels(levels: unknown): BlindLevel[] {
  const clean = sanitizeBlindLevels(levels);
  fs.writeFileSync(STORE_PATH, JSON.stringify(clean, null, 2), 'utf-8');
  return clean;
}
