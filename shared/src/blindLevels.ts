import type { BlindLevel, TableSettings } from './types.js';

export const DEFAULT_BLIND_LEVELS: BlindLevel[] = [
  { smallBlind: 10, bigBlind: 20, durationMinutes: 15 },
  { smallBlind: 25, bigBlind: 50, durationMinutes: 10 },
  { smallBlind: 50, bigBlind: 100, durationMinutes: 15 },
  { smallBlind: 100, bigBlind: 200, durationMinutes: 10 },
  { smallBlind: 150, bigBlind: 300, durationMinutes: 15 },
  { smallBlind: 200, bigBlind: 400, durationMinutes: 10 },
  { smallBlind: 250, bigBlind: 500, durationMinutes: 15 },
  { smallBlind: 500, bigBlind: 1000, durationMinutes: 10 },
  { smallBlind: 1000, bigBlind: 2000, durationMinutes: 15 },
  { smallBlind: 2500, bigBlind: 5000, durationMinutes: 0 },
];

export function getRebuyAmount(
  settings: Pick<TableSettings, 'startingStack' | 'bigBlind'>
): number {
  return Math.max(settings.startingStack, settings.bigBlind * 10);
}
