import { describe, expect, it } from 'vitest';
import {
  INPUT_LIMITS,
  parseStrictInt,
  sanitizeAvatarId,
  sanitizeChatText,
  sanitizeDigitsOnly,
  sanitizePlayerName,
  sanitizeRoomCode,
  toSafeInt,
} from '@pokeromatic/shared';
import { sanitizeBlindLevels } from '../rooms/blindLevelsStore.js';

describe('shared validation helpers', () => {
  it('strictly validates integers and rejects floats, letters, signs, scientific notation, and out-of-range values', () => {
    expect(parseStrictInt(1000, 1, 10_000_000)).toBe(1000);
    expect(parseStrictInt('2500', 1, 10_000_000)).toBe(2500);
    expect(parseStrictInt(' 42 ', 1, 100)).toBe(42);

    expect(parseStrictInt(10.5, 1, 100)).toBeNull();
    expect(parseStrictInt('10.5', 1, 100)).toBeNull();
    expect(parseStrictInt('1e5', 1, 1_000_000)).toBeNull();
    expect(parseStrictInt('0x10', 1, 100)).toBeNull();
    expect(parseStrictInt('-50', -100, 100)).toBeNull();
    expect(parseStrictInt('+50', 1, 100)).toBeNull();
    expect(parseStrictInt('100abc', 1, 1000)).toBeNull();
    expect(parseStrictInt('<script>1</script>', 1, 100)).toBeNull();
    expect(parseStrictInt('', 0, 100)).toBeNull();
    expect(parseStrictInt(Number.NaN, 0, 100)).toBeNull();
    expect(parseStrictInt(Number.POSITIVE_INFINITY, 0, 100)).toBeNull();
    expect(parseStrictInt(0, 1, 100)).toBeNull();
    expect(parseStrictInt(101, 1, 100)).toBeNull();
    expect(parseStrictInt(null, 0, 100)).toBeNull();
    expect(parseStrictInt({}, 0, 100)).toBeNull();
  });

  it('casts valid numeric values to clamped integers and falls back on malformed strings', () => {
    expect(toSafeInt(42.9, 10, 1, 100)).toBe(42);
    expect(toSafeInt('75', 10, 1, 100)).toBe(75);
    expect(toSafeInt(999, 10, 1, 100)).toBe(100);
    expect(toSafeInt(-5, 10, 1, 100)).toBe(1);
    expect(toSafeInt('1e5', 10, 1, 1_000_000)).toBe(10);
    expect(toSafeInt('12abc', 10, 1, 100)).toBe(10);
    expect(toSafeInt(Number.NaN, 10, 1, 100)).toBe(10);
  });

  it('strips non-digits in sanitizeDigitsOnly', () => {
    expect(sanitizeDigitsOnly('12a3.4-5e6')).toBe('123456');
    expect(sanitizeDigitsOnly('123456789012', 8)).toBe('12345678');
  });

  it('sanitizes player names, room codes, chat text, and avatar ids', () => {
    expect(sanitizePlayerName('  Sir\u0000\u202E  Alice \n  ')).toBe('Sir Alice');
    expect(sanitizePlayerName('A'.repeat(60))).toHaveLength(INPUT_LIMITS.MAX_PLAYER_NAME_LENGTH);
    expect(sanitizePlayerName(12345)).toBe('');

    expect(sanitizeRoomCode(' k7-m9!p2 ')).toBe('K7M9P2');
    expect(sanitizeRoomCode(null)).toBe('');

    expect(sanitizeChatText('Hello\r\n\t\u0007World!')).toBe('Hello World!');
    expect(sanitizeChatText('x'.repeat(500))).toHaveLength(INPUT_LIMITS.MAX_CHAT_LENGTH);

    expect(sanitizeAvatarId('baron')).toBe('baron');
    expect(sanitizeAvatarId('<img src=x>')).toBe('fox');
  });

  it('sanitizes blind levels to bounded integers with bigBlind >= smallBlind', () => {
    const cleaned = sanitizeBlindLevels([
      { smallBlind: 25.9, bigBlind: 10.4, durationMinutes: 12.8 },
      { smallBlind: 'abc' as unknown as number, bigBlind: 999_999_999, durationMinutes: '1e3' as unknown as number },
    ]);
    expect(cleaned).toEqual([
      { smallBlind: 25, bigBlind: 25, durationMinutes: 12 },
      { smallBlind: 10, bigBlind: INPUT_LIMITS.MAX_BLIND, durationMinutes: 0 },
    ]);
  });
});
