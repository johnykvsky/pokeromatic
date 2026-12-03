import { describe, expect, it } from 'vitest';
import { computeValidActions } from '../betting.js';

describe('computeValidActions', () => {
  it('computes opening bet presets (Min=BB, 2x, 3x, Pot, All-In)', () => {
    const res = computeValidActions({
      seatCurrentBet: 0,
      seatStack: 1000,
      hasActedThisStreet: false,
      tableCurrentBet: 0,
      minRaiseIncrement: 20,
      potTotal: 150,
      bigBlind: 20,
      otherActivePlayersCount: 2,
    });

    expect(res.canCheck).toBe(true);
    expect(res.canBetOrRaise).toBe(true);
    expect(res.isRaise).toBe(false);
    expect(res.minBetTo).toBe(20);
    expect(res.maxBetTo).toBe(1000);
    expect(res.presets).toEqual([
      { id: 'min', label: 'Min Bet', amount: 20, disabled: false },
      { id: 'x2', label: '2x', amount: 40, disabled: false },
      { id: 'x3', label: '3x', amount: 60, disabled: false },
      { id: 'pot', label: 'Pot', amount: 150, disabled: false },
      { id: 'allIn', label: 'All-In', amount: 1000, disabled: false },
    ]);
  });

  it('computes facing raise presets (Min, 2x, 3x, Pot, All-In)', () => {
    const res = computeValidActions({
      seatCurrentBet: 0,
      seatStack: 1000,
      hasActedThisStreet: false,
      tableCurrentBet: 60,
      minRaiseIncrement: 40,
      potTotal: 90,
      bigBlind: 20,
      otherActivePlayersCount: 1,
    });

    expect(res.canCheck).toBe(false);
    expect(res.callAmount).toBe(60);
    expect(res.isRaise).toBe(true);
    expect(res.minBetTo).toBe(100);
    expect(res.presets).toEqual([
      { id: 'min', label: 'Min Raise', amount: 100, disabled: false },
      { id: 'x2', label: '2x', amount: 120, disabled: false },
      { id: 'x3', label: '3x', amount: 180, disabled: false },
      { id: 'pot', label: 'Pot', amount: 210, disabled: false },
      { id: 'allIn', label: 'All-In', amount: 1000, disabled: false },
    ]);
  });

  it('disables raising when player already acted and facing a short all-in', () => {
    const res = computeValidActions({
      seatCurrentBet: 100,
      seatStack: 900,
      hasActedThisStreet: true,
      tableCurrentBet: 120,
      minRaiseIncrement: 100,
      potTotal: 320,
      bigBlind: 20,
      otherActivePlayersCount: 1,
    });

    expect(res.callAmount).toBe(20);
    expect(res.canBetOrRaise).toBe(false);
    expect(res.presets.every((p) => p.disabled)).toBe(true);
  });
});
