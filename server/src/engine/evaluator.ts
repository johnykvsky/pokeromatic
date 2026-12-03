import pokersolver from 'pokersolver';
import type { Card } from '@pokeromatic/shared';

const { Hand } = pokersolver;

export interface SolvedPlayerHand {
  playerId: string;
  hand: InstanceType<typeof Hand>;
  descr: string;
  bestCards: Card[];
}

function normalizeSolverCard(c: { value: string; suit: string }): Card {
  const rank = c.value === '1' ? 'A' : c.value;
  return `${rank}${c.suit}` as Card;
}

export function describePlayerHand(
  holeCards: [Card, Card],
  communityCards: Card[]
): string {
  const hand = Hand.solve([...holeCards, ...communityCards]);
  return hand.descr ?? '';
}

export function solvePlayerHands(
  contenders: { playerId: string; holeCards: [Card, Card] }[],
  communityCards: Card[]
): Map<string, SolvedPlayerHand> {
  const result = new Map<string, SolvedPlayerHand>();
  for (const c of contenders) {
    const hand = Hand.solve([...c.holeCards, ...communityCards]);
    const bestCards = (hand.cards ?? []).map(normalizeSolverCard);
    result.set(c.playerId, {
      playerId: c.playerId,
      hand,
      descr: hand.descr,
      bestCards,
    });
  }
  return result;
}

export function determinePotWinners(
  eligiblePlayerIds: string[],
  solvedHands: Map<string, SolvedPlayerHand>
): { winnerIds: string[]; handName: string } {
  const handToPlayer = new Map<InstanceType<typeof Hand>, string>();
  const hands: InstanceType<typeof Hand>[] = [];

  for (const playerId of eligiblePlayerIds) {
    const solved = solvedHands.get(playerId);
    if (solved) {
      handToPlayer.set(solved.hand, playerId);
      hands.push(solved.hand);
    }
  }

  if (hands.length === 0) {
    return { winnerIds: [], handName: '' };
  }

  const winningHands = Hand.winners(hands);
  const winnerIds: string[] = [];
  for (const h of winningHands) {
    const pid = handToPlayer.get(h);
    if (pid) winnerIds.push(pid);
  }

  const handName = winningHands[0]?.descr ?? '';
  return { winnerIds, handName };
}
