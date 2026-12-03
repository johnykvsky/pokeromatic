import type { Card } from '@pokeromatic/shared';

const RANK_INDEX: Record<string, number> = {
  '2': 0,
  '3': 1,
  '4': 2,
  '5': 3,
  '6': 4,
  '7': 5,
  '8': 6,
  '9': 7,
  T: 8,
  J: 9,
  Q: 10,
  K: 11,
  A: 12,
};

const SUIT_INDEX: Record<string, number> = {
  s: 0,
  h: 1,
  d: 2,
  c: 3,
};

const POPCOUNT = new Uint8Array(8192);
const STRAIGHT_HIGH = new Int8Array(8192);
const TOP5_SCORE = new Int32Array(8192);

for (let mask = 0; mask < 8192; mask++) {
  let bits = 0;
  let score = 0;
  let picked = 0;
  for (let r = 12; r >= 0; r--) {
    if (mask & (1 << r)) {
      bits += 1;
      if (picked < 5) {
        score = (score << 4) | r;
        picked += 1;
      }
    }
  }
  POPCOUNT[mask] = bits;
  TOP5_SCORE[mask] = score;

  let straight = -1;
  for (let high = 12; high >= 4; high--) {
    const windowMask = 0b11111 << (high - 4);
    if ((mask & windowMask) === windowMask) {
      straight = high;
      break;
    }
  }
  if (straight === -1 && (mask & 0x100f) === 0x100f) {
    // Wheel straight: A-2-3-4-5 (5-high => rank index 3)
    straight = 3;
  }
  STRAIGHT_HIGH[mask] = straight;
}

export function encodeCard(card: Card): number {
  return SUIT_INDEX[card[1]] * 13 + RANK_INDEX[card[0]];
}

// Reusable scratch buffers (safe in single-threaded JS)
const SUIT_MASKS = new Int32Array(4);
const RANK_COUNTS = new Uint8Array(13);

/**
 * Fast exact 7-card Hold'em hand ranker returning a comparable integer score
 * (higher score strictly beats lower score; equal scores are exact ties).
 */
export function evaluate7Encoded(
  c0: number,
  c1: number,
  c2: number,
  c3: number,
  c4: number,
  c5: number,
  c6: number
): number {
  SUIT_MASKS[0] = 0;
  SUIT_MASKS[1] = 0;
  SUIT_MASKS[2] = 0;
  SUIT_MASKS[3] = 0;
  RANK_COUNTS.fill(0);

  let rankMask = 0;

  let r = c0 % 13;
  SUIT_MASKS[(c0 / 13) | 0] |= 1 << r;
  RANK_COUNTS[r] += 1;
  rankMask |= 1 << r;

  r = c1 % 13;
  SUIT_MASKS[(c1 / 13) | 0] |= 1 << r;
  RANK_COUNTS[r] += 1;
  rankMask |= 1 << r;

  r = c2 % 13;
  SUIT_MASKS[(c2 / 13) | 0] |= 1 << r;
  RANK_COUNTS[r] += 1;
  rankMask |= 1 << r;

  r = c3 % 13;
  SUIT_MASKS[(c3 / 13) | 0] |= 1 << r;
  RANK_COUNTS[r] += 1;
  rankMask |= 1 << r;

  r = c4 % 13;
  SUIT_MASKS[(c4 / 13) | 0] |= 1 << r;
  RANK_COUNTS[r] += 1;
  rankMask |= 1 << r;

  r = c5 % 13;
  SUIT_MASKS[(c5 / 13) | 0] |= 1 << r;
  RANK_COUNTS[r] += 1;
  rankMask |= 1 << r;

  r = c6 % 13;
  SUIT_MASKS[(c6 / 13) | 0] |= 1 << r;
  RANK_COUNTS[r] += 1;
  rankMask |= 1 << r;

  // Flush or Straight Flush (if 5+ cards share a suit, Quads / Full House are impossible)
  for (let s = 0; s < 4; s++) {
    const sm = SUIT_MASKS[s];
    if (POPCOUNT[sm] >= 5) {
      const sf = STRAIGHT_HIGH[sm];
      if (sf !== -1) {
        return (8 << 20) | sf;
      }
      return (5 << 20) | TOP5_SCORE[sm];
    }
  }

  let quad = -1;
  let trips1 = -1;
  let trips2 = -1;
  let pair1 = -1;
  let pair2 = -1;

  for (let rank = 12; rank >= 0; rank--) {
    const cnt = RANK_COUNTS[rank];
    if (cnt === 4) {
      quad = rank;
    } else if (cnt === 3) {
      if (trips1 === -1) trips1 = rank;
      else trips2 = rank;
    } else if (cnt === 2) {
      if (pair1 === -1) pair1 = rank;
      else if (pair2 === -1) pair2 = rank;
    }
  }

  if (quad !== -1) {
    let kicker = 0;
    for (let rank = 12; rank >= 0; rank--) {
      if (rank !== quad && RANK_COUNTS[rank] > 0) {
        kicker = rank;
        break;
      }
    }
    return (7 << 20) | (quad << 16) | (kicker << 12);
  }

  if (trips1 !== -1 && (trips2 !== -1 || pair1 !== -1)) {
    const fhPair = trips2 > pair1 ? trips2 : pair1;
    return (6 << 20) | (trips1 << 16) | (fhPair << 12);
  }

  const straight = STRAIGHT_HIGH[rankMask];
  if (straight !== -1) {
    return (4 << 20) | straight;
  }

  if (trips1 !== -1) {
    let k1 = 0;
    let k2 = 0;
    let found = 0;
    for (let rank = 12; rank >= 0; rank--) {
      if (rank !== trips1 && RANK_COUNTS[rank] > 0) {
        if (found === 0) k1 = rank;
        else {
          k2 = rank;
          break;
        }
        found += 1;
      }
    }
    return (3 << 20) | (trips1 << 16) | (k1 << 12) | (k2 << 8);
  }

  if (pair1 !== -1 && pair2 !== -1) {
    let kicker = 0;
    for (let rank = 12; rank >= 0; rank--) {
      if (rank !== pair1 && rank !== pair2 && RANK_COUNTS[rank] > 0) {
        kicker = rank;
        break;
      }
    }
    return (2 << 20) | (pair1 << 16) | (pair2 << 12) | (kicker << 8);
  }

  if (pair1 !== -1) {
    let k1 = 0;
    let k2 = 0;
    let k3 = 0;
    let found = 0;
    for (let rank = 12; rank >= 0; rank--) {
      if (rank !== pair1 && RANK_COUNTS[rank] > 0) {
        if (found === 0) k1 = rank;
        else if (found === 1) k2 = rank;
        else {
          k3 = rank;
          break;
        }
        found += 1;
      }
    }
    return (1 << 20) | (pair1 << 16) | (k1 << 12) | (k2 << 8) | (k3 << 4);
  }

  return TOP5_SCORE[rankMask];
}

export interface EquityContender {
  playerId: string;
  holeCards: [Card, Card];
}

/**
 * Computes each contender's win/tie equity percentage (0..100, summing to 100)
 * using only publicly visible cards (contenders' revealed hands + communityCards).
 *
 * - River (5 cards): exact
 * - Turn (4 cards): exact enumeration of all remaining river cards
 * - Flop (3 cards): exact enumeration of all C(N, 2) turn+river combinations
 * - Preflop (0 cards): fast Monte Carlo simulation (3,000 runouts)
 */
export function calculateAllInEquity(
  contenders: EquityContender[],
  communityCards: Card[],
  monteCarloSamples = 3000
): Map<string, number> {
  const result = new Map<string, number>();
  const n = contenders.length;
  if (n < 2) return result;

  const used = new Uint8Array(52);
  const holes = new Int32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const a = encodeCard(contenders[i].holeCards[0]);
    const b = encodeCard(contenders[i].holeCards[1]);
    holes[i * 2] = a;
    holes[i * 2 + 1] = b;
    used[a] = 1;
    used[b] = 1;
  }

  const board = communityCards.map(encodeCard);
  for (const c of board) {
    used[c] = 1;
  }

  const remaining: number[] = [];
  for (let c = 0; c < 52; c++) {
    if (!used[c]) remaining.push(c);
  }

  const equityShares = new Float64Array(n);
  const scores = new Int32Array(n);
  let totalBoards = 0;

  const scoreBoard = (b0: number, b1: number, b2: number, b3: number, b4: number) => {
    let best = -1;
    let tieCount = 0;
    for (let i = 0; i < n; i++) {
      const sc = evaluate7Encoded(holes[i * 2], holes[i * 2 + 1], b0, b1, b2, b3, b4);
      scores[i] = sc;
      if (sc > best) {
        best = sc;
        tieCount = 1;
      } else if (sc === best) {
        tieCount += 1;
      }
    }
    const share = 1 / tieCount;
    for (let i = 0; i < n; i++) {
      if (scores[i] === best) {
        equityShares[i] += share;
      }
    }
    totalBoards += 1;
  };

  if (board.length === 5) {
    scoreBoard(board[0], board[1], board[2], board[3], board[4]);
  } else if (board.length === 4) {
    for (let i = 0; i < remaining.length; i++) {
      scoreBoard(board[0], board[1], board[2], board[3], remaining[i]);
    }
  } else if (board.length === 3) {
    const remLen = remaining.length;
    for (let i = 0; i < remLen - 1; i++) {
      const r1 = remaining[i];
      for (let j = i + 1; j < remLen; j++) {
        scoreBoard(board[0], board[1], board[2], r1, remaining[j]);
      }
    }
  } else {
    // Preflop (or <3 board cards): Fisher-Yates partial shuffle for each sample
    const need = 5 - board.length;
    const pool = Int32Array.from(remaining);
    const poolLen = pool.length;
    // Fast deterministic-quality xorshift32 PRNG seeded per call for rapid sampling
    let seed = (Date.now() ^ (holes[0] * 2654435761)) >>> 0 || 1;
    const nextRand = () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return seed >>> 0;
    };

    const fullBoard = new Int32Array(5);
    for (let i = 0; i < board.length; i++) fullBoard[i] = board[i];

    for (let sample = 0; sample < monteCarloSamples; sample++) {
      for (let k = 0; k < need; k++) {
        const swapIdx = k + (nextRand() % (poolLen - k));
        const tmp = pool[k];
        pool[k] = pool[swapIdx];
        pool[swapIdx] = tmp;
        fullBoard[board.length + k] = pool[k];
      }
      scoreBoard(fullBoard[0], fullBoard[1], fullBoard[2], fullBoard[3], fullBoard[4]);
    }
  }

  if (totalBoards === 0) return result;

  // Largest-remainder integer percentage rounding summing to 100 (never bumps 0% dead hands)
  const rawPcts = Array.from(equityShares, (s) => (s / totalBoards) * 100);
  const rounded = rawPcts.map((p) => Math.floor(p));
  let remainder = 100 - rounded.reduce((a, b) => a + b, 0);

  const order = rawPcts
    .map((p, idx) => ({ idx, raw: p, frac: p - Math.floor(p) }))
    .filter((x) => x.raw > 0)
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < order.length && remainder > 0; i++) {
    rounded[order[i].idx] += 1;
    remainder -= 1;
  }

  for (let i = 0; i < n; i++) {
    result.set(contenders[i].playerId, rounded[i]);
  }
  return result;
}
