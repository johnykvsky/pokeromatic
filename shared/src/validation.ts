import { AVATARS } from './avatars.js';

export const INPUT_LIMITS = {
  MIN_STARTING_STACK: 20,
  MAX_STARTING_STACK: 10_000_000,
  MIN_REBUY_STACK: 1,
  MAX_REBUY_STACK: 10_000_000,
  MIN_SMALL_BLIND: 1,
  MIN_BIG_BLIND: 2,
  MAX_BLIND: 10_000_000,
  MIN_LEVEL_DURATION_MINUTES: 0,
  MAX_LEVEL_DURATION_MINUTES: 1440,
  MIN_TURN_TIMER_SECONDS: 0,
  MAX_TURN_TIMER_SECONDS: 300,
  MIN_WINNING_COUNT_TARGET: 1,
  MAX_WINNING_COUNT_TARGET: 999,
  MIN_BOT_COUNT: 0,
  MAX_BOT_COUNT: 9,
  MIN_SEAT_INDEX: 0,
  MAX_SEAT_INDEX: 9,
  MAX_PLAYER_NAME_LENGTH: 28,
  MAX_ROOM_CODE_LENGTH: 10,
  MAX_CHAT_LENGTH: 300,
  MAX_PASSWORD_LENGTH: 256,
} as const;

const DIGITS_ONLY_RE = /^\d+$/;
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;
const VALID_AVATAR_IDS = new Set(AVATARS.map((a) => a.id));

/** Strips all non-ASCII-digit characters from an input string (for integer-only inputs). */
export function sanitizeDigitsOnly(raw: string, maxLength = 10): string {
  return raw.replace(/\D+/g, '').slice(0, maxLength);
}

/**
 * Strictly parses an integer (either a finite safe integer number or a digits-only string)
 * within [min, max]. Returns null for floats, signs, letters, scientific notation,
 * NaN, Infinity, empty strings, or out-of-range values.
 */
export function parseStrictInt(raw: unknown, min: number, max: number): number | null {
  if (typeof raw === 'number') {
    if (!Number.isSafeInteger(raw)) return null;
    if (raw < min || raw > max) return null;
    return raw;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!DIGITS_ONLY_RE.test(trimmed)) return null;
    const parsed = Number.parseInt(trimmed, 10);
    if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) return null;
    return parsed;
  }
  return null;
}

/**
 * Casts an unknown numeric input to a clamped safe integer within [min, max],
 * falling back to `fallback` if invalid. Rejects non-digit strings (e.g. "12abc", "1e5", "1.5").
 */
export function toSafeInt(raw: unknown, fallback: number, min: number, max: number): number {
  let value: number;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return fallback;
    value = Math.trunc(raw);
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!DIGITS_ONLY_RE.test(trimmed)) return fallback;
    value = Number.parseInt(trimmed, 10);
  } else {
    return fallback;
  }
  if (!Number.isSafeInteger(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function sanitizePlayerName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(CONTROL_CHARS_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, INPUT_LIMITS.MAX_PLAYER_NAME_LENGTH);
}

export function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, INPUT_LIMITS.MAX_ROOM_CODE_LENGTH);
}

export function sanitizeChatText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(CONTROL_CHARS_RE, '')
    .trim()
    .slice(0, INPUT_LIMITS.MAX_CHAT_LENGTH);
}

export function sanitizeAvatarId(raw: unknown, fallback = 'fox'): string {
  if (typeof raw === 'string' && VALID_AVATAR_IDS.has(raw)) {
    return raw;
  }
  return VALID_AVATAR_IDS.has(fallback) ? fallback : AVATARS[0].id;
}
