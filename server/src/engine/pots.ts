export interface PotContributor {
  playerId: string;
  seatIndex: number;
  totalHandBet: number;
  folded: boolean;
}

export interface BuiltPot {
  amount: number;
  eligiblePlayerIds: string[];
}

/**
 * Builds main and side pots from all players' total hand contributions.
 * Merges consecutive pot layers that have the exact same set of eligible non-folded players.
 */
export function buildSidePots(contributors: PotContributor[]): BuiltPot[] {
  const positive = contributors.filter((c) => c.totalHandBet > 0);
  if (positive.length === 0) return [];

  const levels = Array.from(new Set(positive.map((c) => c.totalHandBet))).sort((a, b) => a - b);
  const pots: BuiltPot[] = [];
  let prev = 0;

  for (const level of levels) {
    let amount = 0;
    for (const c of positive) {
      amount += Math.max(0, Math.min(c.totalHandBet, level) - prev);
    }

    const eligiblePlayerIds = positive
      .filter((c) => !c.folded && c.totalHandBet >= level)
      .map((c) => c.playerId);

    if (amount > 0) {
      const lastPot = pots[pots.length - 1];
      if (lastPot && samePlayerSet(lastPot.eligiblePlayerIds, eligiblePlayerIds)) {
        lastPot.amount += amount;
      } else {
        pots.push({ amount, eligiblePlayerIds });
      }
    }

    prev = level;
  }

  return pots;
}

function samePlayerSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((id) => setA.has(id));
}

/**
 * Sorts winning player IDs clockwise starting from (dealerSeatIndex + 1) % 10
 * so odd chips are awarded according to standard casino rules.
 */
export function sortWinnersClockwise(
  winnerIds: string[],
  seatIndexByPlayerId: Map<string, number>,
  dealerSeatIndex: number
): string[] {
  const start = (dealerSeatIndex + 1) % 10;
  return [...winnerIds].sort((a, b) => {
    const seatA = seatIndexByPlayerId.get(a) ?? 0;
    const seatB = seatIndexByPlayerId.get(b) ?? 0;
    const distA = (seatA - start + 10) % 10;
    const distB = (seatB - start + 10) % 10;
    return distA - distB;
  });
}
