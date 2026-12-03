import { describe, expect, it } from 'vitest';
import { createShuffledDeck } from '../deck.js';

describe('createShuffledDeck', () => {
  it('creates 52 unique valid cards', () => {
    const deck = createShuffledDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck).size).toBe(52);
    for (const card of deck) {
      expect(card).toMatch(/^[2-9TJQKA][shdc]$/);
    }
  });

  it('produces different orders on repeated calls', () => {
    const d1 = createShuffledDeck();
    const d2 = createShuffledDeck();
    expect(d1.join(',')).not.toBe(d2.join(','));
  });
});
