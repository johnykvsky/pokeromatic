import { describe, expect, it } from 'vitest';
import { getRebuyAmount } from '@pokeromatic/shared';
import { DEFAULT_BLIND_LEVELS, sanitizeBlindLevels } from '../rooms/blindLevelsStore.js';

describe('blindLevelsStore', () => {
  it('defines the expected 10 default blind levels with no limit on the 10th level', () => {
    expect(DEFAULT_BLIND_LEVELS).toEqual([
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
    ]);
  });

  it('calculates rebuy amount as max(startingStack, bigBlind * 10)', () => {
    const startingStack = 1000;
    const amounts = DEFAULT_BLIND_LEVELS.map((lvl) =>
      getRebuyAmount({ startingStack, bigBlind: lvl.bigBlind })
    );
    expect(amounts).toEqual([1000, 1000, 1000, 2000, 3000, 4000, 5000, 10000, 20000, 50000]);
  });

  it('falls back to a cloned copy of default blind levels on invalid or empty input', () => {
    const empty = sanitizeBlindLevels([]);
    expect(empty).toEqual(DEFAULT_BLIND_LEVELS);
    expect(empty).not.toBe(DEFAULT_BLIND_LEVELS);
    expect(empty[0]).not.toBe(DEFAULT_BLIND_LEVELS[0]);

    expect(sanitizeBlindLevels(null)).toEqual(DEFAULT_BLIND_LEVELS);
  });
});
