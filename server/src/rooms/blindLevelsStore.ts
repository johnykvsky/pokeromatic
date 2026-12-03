import fs from 'node:fs';
import path from 'node:path';
import type { BlindLevel } from '@pokeromatic/shared';

const STORE_PATH = path.resolve(process.cwd(), 'blind-levels.json');

export const DEFAULT_BLIND_LEVELS: BlindLevel[] = [
  { smallBlind: 10, bigBlind: 20, durationMinutes: 10 },
  { smallBlind: 20, bigBlind: 40, durationMinutes: 10 },
  { smallBlind: 40, bigBlind: 80, durationMinutes: 0 },
];

export function sanitizeBlindLevels(levels: unknown): BlindLevel[] {
  if (!Array.isArray(levels) || levels.length === 0) {
    return DEFAULT_BLIND_LEVELS.map((l) => ({ ...l }));
  }
  return levels.slice(0, 10).map((raw) => {
    const item = raw as Partial<BlindLevel>;
    return {
      smallBlind: Math.max(1, Math.floor(Number(item?.smallBlind) || 10)),
      bigBlind: Math.max(2, Math.floor(Number(item?.bigBlind) || 20)),
      durationMinutes: Math.max(0, Number(item?.durationMinutes) || 0),
    };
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
