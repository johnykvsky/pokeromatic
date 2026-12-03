import { describe, expect, it } from 'vitest';
import { buildSidePots, sortWinnersClockwise } from '../pots.js';

describe('buildSidePots', () => {
  it('builds main pot and two side pots for 3-way all-in with folded dead money', () => {
    const pots = buildSidePots([
      { playerId: 'p1', seatIndex: 0, totalHandBet: 100, folded: false },
      { playerId: 'p2', seatIndex: 1, totalHandBet: 300, folded: false },
      { playerId: 'p3', seatIndex: 2, totalHandBet: 500, folded: false },
      { playerId: 'p4', seatIndex: 3, totalHandBet: 50, folded: true },
    ]);

    // Main pot: 50*4 (up to 50) + 50*3 (50..100) = 350, eligible: p1, p2, p3
    // Side pot 1: 200*2 = 400, eligible: p2, p3
    // Side pot 2 (uncalled excess): 200*1 = 200, eligible: p3
    expect(pots).toEqual([
      { amount: 350, eligiblePlayerIds: ['p1', 'p2', 'p3'] },
      { amount: 400, eligiblePlayerIds: ['p2', 'p3'] },
      { amount: 200, eligiblePlayerIds: ['p3'] },
    ]);
  });

  it('sorts winners clockwise from dealer+1 for odd-chip splits', () => {
    const seatMap = new Map<string, number>([
      ['p1', 1],
      ['p2', 4],
      ['p3', 8],
    ]);
    // Dealer at seat 4 -> clockwise from seat 5: seat 8 (p3), seat 1 (p1), seat 4 (p2)
    expect(sortWinnersClockwise(['p1', 'p2', 'p3'], seatMap, 4)).toEqual(['p3', 'p1', 'p2']);
  });
});
