import { randomInt } from 'node:crypto';
import type { PlayerActionPayload, ValidActionsInfo } from '@pokeromatic/shared';

export interface BotProfile {
  name: string;
  avatarId: string;
}

export const CLUB_BOT_PROFILES: BotProfile[] = [
  { name: 'Lord Arthur', avatarId: 'baron' },
  { name: 'Countess Clara', avatarId: 'duchess' },
  { name: 'Sir Reginald', avatarId: 'whisky' },
  { name: 'Baron Victor', avatarId: 'cigar' },
  { name: 'Lady Beatrice', avatarId: 'bordeaux' },
  { name: 'Duke Leopold', avatarId: 'stag' },
  { name: 'Colonel Henry', avatarId: 'watch' },
  { name: 'Madame Evelyn', avatarId: 'crown' },
  { name: 'Squire Charles', avatarId: 'chess' },
];

/**
 * Picks a legal, natural-feeling random poker action for a bot player using CSPRNG.
 */
export function chooseBotAction(valid: ValidActionsInfo): PlayerActionPayload {
  const roll = randomInt(0, 100);

  const pickRaiseAmount = (): number => {
    const nonAllInPresets = valid.presets.filter((p) => !p.disabled && p.id !== 'allIn');
    // 10% chance to shove all-in if available, otherwise pick from non-all-in presets
    if (nonAllInPresets.length === 0 || randomInt(0, 100) < 10) {
      return valid.maxBetTo;
    }
    const chosen = nonAllInPresets[randomInt(0, nonAllInPresets.length)];
    return chosen.amount;
  };

  if (valid.canCheck) {
    // 68% Check, 32% Bet (when able)
    if (valid.canBetOrRaise && roll >= 68) {
      return { type: 'BET_OR_RAISE', amount: pickRaiseAmount() };
    }
    return { type: 'CHECK' };
  }

  // Facing a bet: 30% Fold, 50% Call, 20% Raise (when able)
  if (roll < 30) {
    return { type: 'FOLD' };
  }
  if (roll >= 80 && valid.canBetOrRaise) {
    return { type: 'BET_OR_RAISE', amount: pickRaiseAmount() };
  }
  return { type: 'CALL' };
}
