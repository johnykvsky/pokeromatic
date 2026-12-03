import { describe, expect, it } from 'vitest';
import type { Card } from '@pokeromatic/shared';
import { createShuffledDeck } from '../deck.js';
import { determinePotWinners, solvePlayerHands } from '../evaluator.js';
import { calculateAllInEquity, encodeCard, evaluate7Encoded } from '../equity.js';

describe('All-in equity & fast 7-card evaluator', () => {
  it('agrees 100% with pokersolver across 300 random 7-card head-to-head hands', () => {
    for (let i = 0; i < 300; i++) {
      const deck = createShuffledDeck();
      const h1: [Card, Card] = [deck[0], deck[1]];
      const h2: [Card, Card] = [deck[2], deck[3]];
      const board = deck.slice(4, 9);

      const solved = solvePlayerHands(
        [
          { playerId: 'p1', holeCards: h1 },
          { playerId: 'p2', holeCards: h2 },
        ],
        board
      );
      const { winnerIds } = determinePotWinners(['p1', 'p2'], solved);

      const s1 = evaluate7Encoded(
        encodeCard(h1[0]),
        encodeCard(h1[1]),
        encodeCard(board[0]),
        encodeCard(board[1]),
        encodeCard(board[2]),
        encodeCard(board[3]),
        encodeCard(board[4])
      );
      const s2 = evaluate7Encoded(
        encodeCard(h2[0]),
        encodeCard(h2[1]),
        encodeCard(board[0]),
        encodeCard(board[1]),
        encodeCard(board[2]),
        encodeCard(board[3]),
        encodeCard(board[4])
      );

      if (winnerIds.length === 2) {
        expect(s1).toBe(s2);
      } else if (winnerIds[0] === 'p1') {
        expect(s1).toBeGreaterThan(s2);
      } else {
        expect(s2).toBeGreaterThan(s1);
      }
    }
  });

  it('computes exact River, Turn, Flop, and accurate Preflop all-in equity', () => {
    // 1) River: exact 100% / 0%
    const river = calculateAllInEquity(
      [
        { playerId: 'p1', holeCards: ['As', 'Ah'] },
        { playerId: 'p2', holeCards: ['Ks', 'Kh'] },
      ],
      ['2c', '7d', '9s', 'Jc', '3h']
    );
    expect(river.get('p1')).toBe(100);
    expect(river.get('p2')).toBe(0);

    // 2) River exact chop: 50% / 50%
    const chop = calculateAllInEquity(
      [
        { playerId: 'p1', holeCards: ['As', '2s'] },
        { playerId: 'p2', holeCards: ['Ac', '3c'] },
      ],
      ['Kh', 'Qh', 'Jh', 'Th', '9h']
    );
    expect(chop.get('p1')).toBe(50);
    expect(chop.get('p2')).toBe(50);

    // 3) Turn: AA vs KK on dry board -> KK has exactly 2 outs out of 44 remaining cards (~4.55% -> 5%)
    const turn = calculateAllInEquity(
      [
        { playerId: 'p1', holeCards: ['As', 'Ah'] },
        { playerId: 'p2', holeCards: ['Ks', 'Kh'] },
      ],
      ['2c', '7d', '9s', 'Jc']
    );
    expect(turn.get('p1')).toBe(95);
    expect(turn.get('p2')).toBe(5);

    // 4) Flop: flush draw (9 outs on turn or river ≈ 35%) vs top pair
    const flop = calculateAllInEquity(
      [
        { playerId: 'p1', holeCards: ['Ah', 'Kh'] },
        { playerId: 'p2', holeCards: ['Qd', 'Js'] },
      ],
      ['Qh', '7h', '2c']
    );
    // Ah Kh has 9 hearts + 3 Aces + 3 Kings = 15 outs! (~54% favorite!)
    expect(flop.get('p1')! + flop.get('p2')!).toBe(100);
    expect(flop.get('p1')!).toBeGreaterThanOrEqual(52);
    expect(flop.get('p1')!).toBeLessThanOrEqual(57);

    // 5) Preflop: AA vs KK (~82% / 18%)
    const preflop = calculateAllInEquity(
      [
        { playerId: 'p1', holeCards: ['As', 'Ah'] },
        { playerId: 'p2', holeCards: ['Ks', 'Kh'] },
      ],
      [],
      4000
    );
    expect(preflop.get('p1')! + preflop.get('p2')!).toBe(100);
    expect(preflop.get('p1')!).toBeGreaterThanOrEqual(79);
    expect(preflop.get('p1')!).toBeLessThanOrEqual(85);
  });
});
