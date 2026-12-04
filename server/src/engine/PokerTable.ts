import { randomInt, randomUUID } from 'node:crypto';
import {
  getRebuyAmount,
  INPUT_LIMITS,
  parseStrictInt,
  toSafeInt,
  type ActionLogEntry,
  type BlindLevel,
  type Card,
  type CardBackTheme,
  type ChatMessage,
  type ClientTableState,
  type HandWinnerSummary,
  type IceServerConfig,
  type MatchWinner,
  type PlayerActionPayload,
  type PlayerStatus,
  type PotDisplay,
  type PreAction,
  type SeatState,
  type Street,
  type TableSettings,
  type ValidActionsInfo,
} from '@pokerosan/shared';
import { createShuffledDeck } from './deck.js';
import { buildSidePots, sortWinnersClockwise } from './pots.js';
import { describePlayerHand, determinePotWinners, solvePlayerHands } from './evaluator.js';
import { calculateAllInEquity } from './equity.js';
import { computeValidActions } from './betting.js';
import { chooseBotAction, CLUB_BOT_PROFILES } from './botLogic.js';
import {
  DEFAULT_MESSAGE_PACK,
  DISABLED_MESSAGE_PACK,
  pickBotChatComment,
  pickCrowdComment,
  resolveValidBotChatPack,
  resolveValidCrowdPack,
  type CrowdEvent,
} from './crowdBot.js';

export interface InternalSeat {
  seatIndex: number;
  playerId: string;
  sessionToken: string;
  name: string;
  avatarId: string;
  stack: number;
  currentBet: number;
  totalHandBet: number;
  status: PlayerStatus;
  wins: number;
  rebuys: number;
  isConnected: boolean;
  isHost: boolean;
  isBot: boolean;
  hasCards: boolean;
  cardsRevealed: boolean;
  holeCards: [Card, Card] | null;
  hasActedThisStreet: boolean;
  preAction: PreAction | null;
  lastActionText: string | null;
  isDealer: boolean;
  isSmallBlind: boolean;
  isBigBlind: boolean;
  isVoiceJoined: boolean;
  isMuted: boolean;
}

export interface PokerTableCallbacks {
  onStateChange?: () => void;
  onSfx?: (kind: 'deal' | 'chip' | 'check' | 'fold' | 'win' | 'turn') => void;
  onHandStart?: (info: {
    handNumber: number;
    eligiblePlayers: number;
    smallBlind: number;
    bigBlind: number;
  }) => void;
}

export interface PokerTableOptions {
  roomId: string;
  settings?: Partial<TableSettings>;
  iceServers?: IceServerConfig[];
  callbacks?: PokerTableCallbacks;
  /** Override delays for deterministic unit testing */
  timers?: {
    showdownMs?: number;
    runoutMs?: number;
    preActionMs?: number;
    botActionMs?: number;
    crowdChanceOverride?: number;
    crowdCooldownMs?: number;
    botChatChanceOverride?: number;
    botChatCooldownMs?: number;
  };
}

const CARD_BACK_THEMES: CardBackTheme[] = ['navy', 'burgundy', 'obsidian'];

/**
 * Symmetric, evenly-spaced seat offsets (relative to anchor seat 0)
 * around the 10-seat oval table for initial batch seating of 1..9 bots.
 *
 * Visual layout (clockwise from anchor 0 at bottom-center):
 *          4     5     6
 *       3                 7
 *       2                 8
 *          1     0     9
 */
const IDEAL_BOT_OFFSETS: Record<number, readonly number[]> = {
  1: [5],
  2: [3, 7],
  3: [3, 5, 7],
  4: [2, 4, 6, 8],
  5: [2, 3, 5, 7, 8],
  6: [2, 3, 4, 6, 7, 8],
  7: [1, 3, 4, 5, 6, 7, 9],
  8: [1, 2, 3, 4, 6, 7, 8, 9],
  9: [1, 2, 3, 4, 5, 6, 7, 8, 9],
};

/** Preferred offset order when multiple empty seats tie on spacing distance. */
const SEAT_TIEBREAK_OFFSETS: readonly number[] = [5, 3, 7, 2, 8, 4, 6, 1, 9, 0];

function pickRandomCardBackTheme(): CardBackTheme {
  return CARD_BACK_THEMES[randomInt(0, CARD_BACK_THEMES.length)];
}

const DEFAULT_SETTINGS: TableSettings = {
  smallBlind: 10,
  bigBlind: 20,
  startingStack: 1000,
  turnTimerSeconds: 30,
  blindLevels: [{ smallBlind: 10, bigBlind: 20, durationMinutes: 0 }],
  crowdPack: DEFAULT_MESSAGE_PACK,
  botChatPack: DEFAULT_MESSAGE_PACK,
  winningCountTarget: 0,
  customRebuy: false,
};

function normalizeBlindLevels(
  levels: BlindLevel[] | undefined,
  fallbackSb: number,
  fallbackBb: number
): BlindLevel[] {
  if (!Array.isArray(levels) || levels.length === 0) {
    return [{ smallBlind: fallbackSb, bigBlind: fallbackBb, durationMinutes: 0 }];
  }
  return levels.slice(0, 10).map((raw) => {
    const lvl = raw && typeof raw === 'object' ? raw : ({} as Partial<BlindLevel>);
    const smallBlind = toSafeInt(
      lvl.smallBlind,
      fallbackSb,
      INPUT_LIMITS.MIN_SMALL_BLIND,
      INPUT_LIMITS.MAX_BLIND
    );
    const bigBlind = Math.max(
      smallBlind,
      toSafeInt(
        lvl.bigBlind,
        Math.max(fallbackBb, smallBlind),
        INPUT_LIMITS.MIN_BIG_BLIND,
        INPUT_LIMITS.MAX_BLIND
      )
    );
    const durationMinutes = toSafeInt(
      lvl.durationMinutes,
      0,
      INPUT_LIMITS.MIN_LEVEL_DURATION_MINUTES,
      INPUT_LIMITS.MAX_LEVEL_DURATION_MINUTES
    );
    return { smallBlind, bigBlind, durationMinutes };
  });
}

export class PokerTable {
  readonly roomId: string;
  settings: TableSettings;
  isPaused = false;
  street: Street = 'WAITING';
  handNumber = 0;
  potTotal = 0;
  pots: PotDisplay[] = [];
  communityCards: Card[] = [];
  seats: (InternalSeat | null)[] = Array.from({ length: 10 }, () => null);
  dealerSeatIndex: number | null = null;
  activeSeatIndex: number | null = null;
  turnDeadlineMs: number | null = null;
  currentLevelIndex = 0;
  levelDeadlineMs: number | null = null;
  currentBet = 0;
  minRaiseIncrement: number;
  winners: HandWinnerSummary[] = [];
  matchWinners: MatchWinner[] = [];
  logs: ActionLogEntry[] = [];
  chatMessages: ChatMessage[] = [];
  iceServers: IceServerConfig[];
  cardBackTheme: CardBackTheme = pickRandomCardBackTheme();

  /** Tracks busted sessionTokens so leaving & re-sitting cannot bypass rebuy stack, -2 wins, and rebuy count */
  private bustedTokens = new Map<string, { wins: number; rebuys: number }>();

  /** Number of bots the game initially started with, used to top up bots on restart */
  private initialBotCount = 0;

  /** Tracks bots busted out during a match so Restart can return them to their previous seats/names */
  private eliminatedBots: { seatIndex: number; name: string; avatarId: string }[] = [];

  private deck: Card[] = [];
  private deckCursor = 0;
  private callbacks: PokerTableCallbacks;
  private showdownMs: number;
  private runoutMs: number;
  private preActionMs: number;
  private botActionMs: number | null;
  private crowdChanceOverride: number | null;
  private crowdCooldownMs: number;
  private botChatChanceOverride: number | null;
  private botChatCooldownMs: number;
  private lastCrowdCommentMs = 0;
  private lastBotChatMs = 0;
  private botCounter = 0;

  private turnTimer: NodeJS.Timeout | null = null;
  private preActionTimer: NodeJS.Timeout | null = null;
  private phaseTimer: NodeJS.Timeout | null = null;
  private levelTimer: NodeJS.Timeout | null = null;
  private botRevealTimers: NodeJS.Timeout[] = [];
  private showdownContenderIds = new Set<string>();
  private allInEquityByPlayer = new Map<string, number>();
  private isAllInRunout = false;
  private hasBigThreatThisStreet = false;
  private scaredFoldCommentedThisStreet = false;
  private checkedCountThisStreet = 0;
  private pendingLevelAdvance = false;
  private pausedLevelRemainingMs: number | null = null;

  constructor(options: PokerTableOptions) {
    this.roomId = options.roomId;
    const rawSettings =
      options.settings && typeof options.settings === 'object' ? options.settings : {};
    const sb = toSafeInt(
      rawSettings.smallBlind,
      DEFAULT_SETTINGS.smallBlind,
      INPUT_LIMITS.MIN_SMALL_BLIND,
      INPUT_LIMITS.MAX_BLIND
    );
    const bb = Math.max(
      sb,
      toSafeInt(
        rawSettings.bigBlind,
        DEFAULT_SETTINGS.bigBlind,
        INPUT_LIMITS.MIN_BIG_BLIND,
        INPUT_LIMITS.MAX_BLIND
      )
    );
    const blindLevels = normalizeBlindLevels(rawSettings.blindLevels, sb, bb);
    const startingStack = toSafeInt(
      rawSettings.startingStack,
      DEFAULT_SETTINGS.startingStack,
      INPUT_LIMITS.MIN_STARTING_STACK,
      INPUT_LIMITS.MAX_STARTING_STACK
    );
    const turnTimerSeconds = toSafeInt(
      rawSettings.turnTimerSeconds,
      DEFAULT_SETTINGS.turnTimerSeconds,
      INPUT_LIMITS.MIN_TURN_TIMER_SECONDS,
      INPUT_LIMITS.MAX_TURN_TIMER_SECONDS
    );
    const rawWinTarget = toSafeInt(
      rawSettings.winningCountTarget,
      0,
      0,
      INPUT_LIMITS.MAX_WINNING_COUNT_TARGET
    );
    const winningCountTarget = rawWinTarget > 0 ? rawWinTarget : 0;
    this.settings = {
      ...DEFAULT_SETTINGS,
      smallBlind: blindLevels[0].smallBlind,
      bigBlind: blindLevels[0].bigBlind,
      startingStack,
      turnTimerSeconds,
      blindLevels,
      crowdPack: resolveValidCrowdPack(rawSettings.crowdPack),
      botChatPack: resolveValidBotChatPack(rawSettings.botChatPack),
      winningCountTarget,
      customRebuy: Boolean(rawSettings.customRebuy),
    };
    this.minRaiseIncrement = this.settings.bigBlind;
    this.iceServers = options.iceServers ?? [];
    this.callbacks = options.callbacks ?? {};
    this.showdownMs = options.timers?.showdownMs ?? 5000;
    this.runoutMs = options.timers?.runoutMs ?? 900;
    this.preActionMs = options.timers?.preActionMs ?? 280;
    this.botActionMs = options.timers?.botActionMs ?? null;
    this.crowdChanceOverride = options.timers?.crowdChanceOverride ?? null;
    this.crowdCooldownMs = options.timers?.crowdCooldownMs ?? 6000;
    this.botChatChanceOverride = options.timers?.botChatChanceOverride ?? null;
    this.botChatCooldownMs = options.timers?.botChatCooldownMs ?? 9000;
  }

  destroy(): void {
    this.clearTimers();
    this.clearLevelTimer();
  }

  private clearLevelTimer(): void {
    if (this.levelTimer) {
      clearTimeout(this.levelTimer);
      this.levelTimer = null;
    }
    this.levelDeadlineMs = null;
  }

  private startLevelTimer(overrideMs?: number): void {
    this.clearLevelTimer();
    const current = this.settings.blindLevels[this.currentLevelIndex];
    const hasNext = this.currentLevelIndex + 1 < this.settings.blindLevels.length;
    if (!current || !hasNext || current.durationMinutes <= 0) {
      return;
    }
    const ms = overrideMs ?? Math.round(current.durationMinutes * 60_000);
    if (ms <= 0) return;
    this.levelDeadlineMs = Date.now() + ms;
    this.levelTimer = setTimeout(() => {
      this.onLevelTimerExpired();
    }, ms);
  }

  private onLevelTimerExpired(): void {
    this.levelTimer = null;
    this.levelDeadlineMs = null;
    if (this.currentLevelIndex + 1 >= this.settings.blindLevels.length) return;

    this.pendingLevelAdvance = true;
    if (this.street === 'WAITING' || this.street === 'SHOWDOWN') {
      this.applyPendingLevelAdvance();
      this.callbacks.onStateChange?.();
    } else {
      // Mid-hand: apply cleanly at the start of the next hand
      this.callbacks.onStateChange?.();
    }
  }

  private applyPendingLevelAdvance(): void {
    if (!this.pendingLevelAdvance) return;
    this.pendingLevelAdvance = false;
    if (this.currentLevelIndex + 1 < this.settings.blindLevels.length) {
      this.currentLevelIndex += 1;
      const lvl = this.settings.blindLevels[this.currentLevelIndex];
      this.settings.smallBlind = lvl.smallBlind;
      this.settings.bigBlind = lvl.bigBlind;
      this.addLog(
        'system',
        `Blind level ${this.currentLevelIndex + 1}/${this.settings.blindLevels.length}: ${lvl.smallBlind}/${lvl.bigBlind}.`
      );
      if (!this.isPaused) {
        this.startLevelTimer();
      }
    }
  }

  private clearTimers(): void {
    if (this.turnTimer) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }
    if (this.preActionTimer) {
      clearTimeout(this.preActionTimer);
      this.preActionTimer = null;
    }
    if (this.phaseTimer) {
      clearTimeout(this.phaseTimer);
      this.phaseTimer = null;
    }
    for (const t of this.botRevealTimers) {
      clearTimeout(t);
    }
    this.botRevealTimers = [];
    this.turnDeadlineMs = null;
  }

  addLog(type: ActionLogEntry['type'], text: string, senderName?: string): void {
    this.logs.push({
      id: randomUUID(),
      timestamp: Date.now(),
      type,
      text,
      senderName,
    });
    if (this.logs.length > 100) {
      this.logs = this.logs.slice(-100);
    }
  }

  addChatMessage(params: {
    senderId: string;
    senderName: string;
    avatarId: string;
    text: string;
    isCrowd?: boolean;
  }): void {
    this.chatMessages.push({
      id: randomUUID(),
      timestamp: Date.now(),
      senderId: params.senderId,
      senderName: params.senderName,
      avatarId: params.avatarId,
      text: params.text,
      isCrowd: params.isCrowd,
    });
    if (this.chatMessages.length > 100) {
      this.chatMessages = this.chatMessages.slice(-100);
    }
  }

  private postCrowdReaction(
    event: CrowdEvent,
    vars?: { player?: string; amount?: number; botSeat?: InternalSeat | null }
  ): void {
    const now = Date.now();
    const actingSeat = vars?.botSeat ?? null;
    const botReady =
      event === 'big-win' ||
      this.botChatCooldownMs === 0 ||
      now - this.lastBotChatMs >= this.botChatCooldownMs;

    let botSpoke = false;

    const botChatEnabled = this.settings.botChatPack !== DISABLED_MESSAGE_PACK;
    const crowdEnabled = this.settings.crowdPack !== DISABLED_MESSAGE_PACK;

    // 1) Acting bot first-person comment (always first in line if acting player is a bot)
    if (botChatEnabled && actingSeat && actingSeat.isBot) {
      const botChances: Record<CrowdEvent, number> = {
        'all-in': 45,
        'big-raise': 25,
        'scared-fold': 22,
        'all-check': 22,
        'big-win': 55,
      };
      const botChance = this.botChatChanceOverride ?? botChances[event];

      if (botReady && botChance > 0 && randomInt(0, 100) < botChance) {
        const botComment = pickBotChatComment(
          event,
          {
            player: vars?.player ?? actingSeat.name,
            amount: vars?.amount,
          },
          this.settings.botChatPack
        );
        if (botComment) {
          botSpoke = true;
          this.addChatMessage({
            senderId: actingSeat.playerId,
            senderName: actingSeat.name,
            avatarId: actingSeat.avatarId,
            text: botComment,
          });
          // For all events except 'all-in', bot comment suppresses crowd (no double-post)
          if (event !== 'all-in') {
            this.lastBotChatMs = now;
            return;
          }
        }
      }
    }

    // 2) On 'all-in', another seated bot can ALSO react (without being blocked by the all-in bot)
    if (botChatEnabled && event === 'all-in') {
      const otherBots = this.seats.filter(
        (s): s is InternalSeat =>
          s !== null && s.isBot && s.playerId !== actingSeat?.playerId
      );
      const inHandOtherBots = otherBots.filter(
        (s) => s.status === 'ACTIVE' || s.status === 'ALL_IN'
      );
      const candidates = inHandOtherBots.length > 0 ? inHandOtherBots : otherBots;

      if (candidates.length > 0) {
        const opponentBotChance = this.botChatChanceOverride ?? 30;
        if (botReady && opponentBotChance > 0 && randomInt(0, 100) < opponentBotChance) {
          const reactor = candidates[randomInt(0, candidates.length)];
          const reactorComment = pickBotChatComment(
            'opponent-all-in',
            {
              player: vars?.player ?? actingSeat?.name,
              amount: vars?.amount,
            },
            this.settings.botChatPack
          );
          if (reactorComment) {
            botSpoke = true;
            this.addChatMessage({
              senderId: reactor.playerId,
              senderName: reactor.name,
              avatarId: reactor.avatarId,
              text: reactorComment,
            });
          }
        }
      }
    }

    if (botSpoke) {
      this.lastBotChatMs = now;
    }

    // 3) Roll for the non-playing Crowd commentator (respecting cooldown so chat isn't flooded)
    if (!crowdEnabled) {
      return;
    }
    const crowdChances: Record<CrowdEvent, number> = {
      'all-in': 55,
      'big-raise': 40,
      'scared-fold': 35,
      'all-check': 35,
      'big-win': 65,
    };
    const crowdChance = this.crowdChanceOverride ?? crowdChances[event];
    const crowdReady =
      event === 'big-win' ||
      this.crowdCooldownMs === 0 ||
      now - this.lastCrowdCommentMs >= this.crowdCooldownMs;

    if (!crowdReady || crowdChance <= 0 || randomInt(0, 100) >= crowdChance) {
      return;
    }

    const comment = pickCrowdComment(
      event,
      {
        player: vars?.player,
        amount: vars?.amount,
      },
      this.settings.crowdPack
    );
    if (!comment) return;
    this.lastCrowdCommentMs = now;
    this.addChatMessage({
      senderId: 'crowd',
      senderName: 'Crowd',
      avatarId: 'crowd',
      text: comment,
      isCrowd: true,
    });
  }

  findSeatByPlayerId(playerId: string): InternalSeat | null {
    for (const s of this.seats) {
      if (s && s.playerId === playerId) return s;
    }
    return null;
  }

  findSeatByToken(sessionToken: string): InternalSeat | null {
    for (const s of this.seats) {
      if (s && s.sessionToken === sessionToken) return s;
    }
    return null;
  }

  getOccupiedSeats(): InternalSeat[] {
    return this.seats.filter((s): s is InternalSeat => s !== null);
  }

  getEligibleSeatsForHand(): InternalSeat[] {
    return this.seats.filter(
      (s): s is InternalSeat => s !== null && s.stack > 0 && s.status !== 'SITTING_OUT'
    );
  }

  seatPlayer(params: {
    seatIndex: number;
    playerId: string;
    sessionToken: string;
    name: string;
    avatarId: string;
    isHost: boolean;
    isBot?: boolean;
  }): { ok: boolean; error?: string } {
    const { seatIndex, playerId, sessionToken, name, avatarId, isHost, isBot = false } = params;
    if (seatIndex < 0 || seatIndex >= 10 || !Number.isInteger(seatIndex)) {
      return { ok: false, error: 'Invalid seat index.' };
    }
    if (this.seats[seatIndex] !== null) {
      return { ok: false, error: 'Seat is already occupied.' };
    }
    if (this.findSeatByPlayerId(playerId)) {
      return { ok: false, error: 'You are already seated.' };
    }

    let initialStack = this.settings.startingStack;
    let initialWins = 0;
    let initialRebuys = 0;
    const previousBusted = this.bustedTokens.get(sessionToken);
    if (previousBusted !== undefined) {
      initialStack = getRebuyAmount(this.settings);
      initialWins = previousBusted.wins - 2;
      initialRebuys = previousBusted.rebuys + 1;
      this.bustedTokens.delete(sessionToken);
    }

    const midHand = this.street !== 'WAITING';
    const seat: InternalSeat = {
      seatIndex,
      playerId,
      sessionToken,
      name,
      avatarId,
      stack: initialStack,
      currentBet: 0,
      totalHandBet: 0,
      status: midHand ? 'FOLDED' : 'ACTIVE',
      wins: initialWins,
      rebuys: initialRebuys,
      isConnected: true,
      isHost,
      isBot,
      hasCards: false,
      cardsRevealed: false,
      holeCards: null,
      hasActedThisStreet: false,
      preAction: null,
      lastActionText: midHand ? 'NEXT HAND' : null,
      isDealer: false,
      isSmallBlind: false,
      isBigBlind: false,
      isVoiceJoined: false,
      isMuted: true,
    };

    this.seats[seatIndex] = seat;
    this.addLog('system', `${name} sat at seat ${seatIndex + 1}.`);

    // If game already started earlier and was waiting for a 2nd player, auto-resume
    if (
      this.street === 'WAITING' &&
      this.handNumber >= 1 &&
      !this.isPaused &&
      this.getEligibleSeatsForHand().length >= 2
    ) {
      this.startNextHand();
    } else {
      this.callbacks.onStateChange?.();
    }

    return { ok: true };
  }

  private pickSpacedSeatIndex(): number {
    const emptyIndices: number[] = [];
    for (let i = 0; i < 10; i++) {
      if (this.seats[i] === null) emptyIndices.push(i);
    }
    if (emptyIndices.length === 0) return -1;
    if (emptyIndices.length === 10) return 0;

    const anchor = this.seats.find((s) => s?.isHost)?.seatIndex ?? 0;

    let bestSeat = emptyIndices[0];
    let bestMinDist = -1;
    let bestGapSize = -1;
    let bestTieRank = Number.POSITIVE_INFINITY;

    for (const idx of emptyIndices) {
      let ccwDist = 1;
      while (ccwDist < 10 && this.seats[(idx - ccwDist + 10) % 10] === null) {
        ccwDist += 1;
      }
      let cwDist = 1;
      while (cwDist < 10 && this.seats[(idx + cwDist) % 10] === null) {
        cwDist += 1;
      }

      const minDist = Math.min(ccwDist, cwDist);
      const gapSize = ccwDist + cwDist;
      const tieRank = SEAT_TIEBREAK_OFFSETS.indexOf((idx - anchor + 10) % 10);

      if (
        minDist > bestMinDist ||
        (minDist === bestMinDist && gapSize > bestGapSize) ||
        (minDist === bestMinDist && gapSize === bestGapSize && tieRank < bestTieRank)
      ) {
        bestSeat = idx;
        bestMinDist = minDist;
        bestGapSize = gapSize;
        bestTieRank = tieRank;
      }
    }

    return bestSeat;
  }

  addBot(preferredSeatIndex?: number): { ok: boolean; error?: string } {
    const targetIdx =
      preferredSeatIndex !== undefined ? preferredSeatIndex : this.pickSpacedSeatIndex();
    if (targetIdx === -1) {
      return { ok: false, error: 'Table is full (10/10 seats occupied).' };
    }
    if (targetIdx < 0 || targetIdx >= 10 || !Number.isInteger(targetIdx)) {
      return { ok: false, error: 'Invalid seat index.' };
    }
    if (this.seats[targetIdx] !== null) {
      return { ok: false, error: 'Seat is already occupied.' };
    }

    const usedNames = new Set(this.getOccupiedSeats().map((s) => s.name));
    const profile =
      CLUB_BOT_PROFILES.find((p) => !usedNames.has(p.name)) ??
      CLUB_BOT_PROFILES[this.botCounter % CLUB_BOT_PROFILES.length];
    this.botCounter += 1;

    const botName = usedNames.has(profile.name)
      ? `${profile.name} ${this.botCounter}`
      : profile.name;

    return this.seatPlayer({
      seatIndex: targetIdx,
      playerId: `bot-${randomUUID()}`,
      sessionToken: `bot-token-${randomUUID()}`,
      name: botName,
      avatarId: profile.avatarId,
      isHost: false,
      isBot: true,
    });
  }

  addBots(count: number): number {
    const requested = Math.max(0, Math.min(10, Math.floor(Number(count) || 0)));
    if (requested === 0) return 0;

    let added = 0;
    const occupied = this.getOccupiedSeats();

    if (occupied.length === 0) {
      if (this.addBot(0).ok) added += 1;
      const remaining = Math.min(requested - added, 9);
      const offsets = IDEAL_BOT_OFFSETS[remaining];
      if (offsets) {
        for (const offset of offsets) {
          if (this.addBot(offset).ok) added += 1;
        }
      }
      if (this.handNumber === 0) {
        this.initialBotCount = this.seats.filter((s) => s !== null && s.isBot).length;
      }
      return added;
    }

    if (occupied.length === 1) {
      const anchor = occupied[0].seatIndex;
      const toAdd = Math.min(requested, 9);
      const offsets = IDEAL_BOT_OFFSETS[toAdd];
      if (offsets) {
        for (const offset of offsets) {
          if (this.addBot((anchor + offset) % 10).ok) added += 1;
        }
      }
      if (this.handNumber === 0) {
        this.initialBotCount = this.seats.filter((s) => s !== null && s.isBot).length;
      }
      return added;
    }

    for (let i = 0; i < requested; i++) {
      if (!this.addBot().ok) break;
      added += 1;
    }
    if (this.handNumber === 0) {
      this.initialBotCount = this.seats.filter((s) => s !== null && s.isBot).length;
    }
    return added;
  }

  removePlayer(playerId: string): void {
    const seat = this.findSeatByPlayerId(playerId);
    if (!seat) return;

    if (seat.status === 'BUSTED' || seat.stack === 0) {
      this.bustedTokens.set(seat.sessionToken, { wins: seat.wins, rebuys: seat.rebuys });
    }

    const wasActiveTurn = this.activeSeatIndex === seat.seatIndex;
    const wasInHand = seat.hasCards && (seat.status === 'ACTIVE' || seat.status === 'ALL_IN');

    // If they were in an active hand, fold them first so pot accounting stays intact
    if (wasInHand && this.street !== 'WAITING' && this.street !== 'SHOWDOWN') {
      seat.status = 'FOLDED';
      seat.preAction = null;
      this.addLog('system', `${seat.name} left the seat (folded).`);
    } else {
      this.addLog('system', `${seat.name} left the table.`);
    }

    this.seats[seat.seatIndex] = null;

    if (this.dealerSeatIndex === seat.seatIndex) {
      // Keep dealerSeatIndex pointing to that index; next hand rotation finds next clockwise seat
    }

    if (wasActiveTurn && this.street !== 'WAITING' && this.street !== 'SHOWDOWN') {
      this.afterPlayerAction();
    } else if (
      this.street !== 'WAITING' &&
      this.street !== 'SHOWDOWN' &&
      this.getNonFoldedSeats().length === 1
    ) {
      this.finishHandUncontested();
    } else {
      this.callbacks.onStateChange?.();
    }
  }

  setSitOut(playerId: string, sittingOut: boolean): void {
    const seat = this.findSeatByPlayerId(playerId);
    if (!seat) return;

    if (sittingOut) {
      if (this.street === 'WAITING' || this.street === 'SHOWDOWN' || !seat.hasCards) {
        if (seat.stack > 0) {
          seat.status = 'SITTING_OUT';
          seat.lastActionText = 'SITTING OUT';
        }
      } else if (seat.status === 'ACTIVE') {
        // Fold them if it's currently in a hand
        if (this.activeSeatIndex === seat.seatIndex) {
          this.handleAction(playerId, { type: 'FOLD' });
          seat.status = 'SITTING_OUT';
        } else {
          seat.status = 'FOLDED';
          seat.preAction = null;
          seat.lastActionText = 'SITTING OUT';
          // Mark as sitting out after hand or immediately if folded
          seat.status = 'SITTING_OUT';
          if (this.getNonFoldedSeats().length === 1) {
            this.finishHandUncontested();
            return;
          }
        }
      }
      this.addLog('system', `${seat.name} is sitting out.`);
    } else {
      if (seat.stack === 0) {
        seat.status = 'BUSTED';
      } else if (this.street === 'WAITING' || this.street === 'SHOWDOWN') {
        seat.status = 'ACTIVE';
        seat.lastActionText = null;
      } else {
        seat.status = 'FOLDED';
        seat.hasCards = false;
        seat.lastActionText = 'NEXT HAND';
      }
      this.addLog('system', `${seat.name} is back.`);

      if (
        this.street === 'WAITING' &&
        this.handNumber >= 1 &&
        !this.isPaused &&
        this.getEligibleSeatsForHand().length >= 2
      ) {
        this.startNextHand();
        return;
      }
    }

    this.callbacks.onStateChange?.();
  }

  rebuy(playerId: string, customAmount?: unknown): { ok: boolean; error?: string } {
    const seat = this.findSeatByPlayerId(playerId);
    if (!seat) {
      return { ok: false, error: 'You are not seated.' };
    }
    if (seat.stack > 0) {
      return { ok: false, error: 'You still have chips.' };
    }

    let rebuyAmount = getRebuyAmount(this.settings);
    if (this.settings.customRebuy && customAmount !== undefined) {
      const parsed = parseStrictInt(
        customAmount,
        INPUT_LIMITS.MIN_REBUY_STACK,
        INPUT_LIMITS.MAX_REBUY_STACK
      );
      if (parsed === null) {
        return {
          ok: false,
          error: `Rebuy stack must be a whole number between ${INPUT_LIMITS.MIN_REBUY_STACK} and ${INPUT_LIMITS.MAX_REBUY_STACK.toLocaleString()}.`,
        };
      }
      rebuyAmount = parsed;
    }
    seat.stack = rebuyAmount;
    seat.wins -= 2;
    seat.rebuys += 1;

    const handInProgress =
      this.street === 'PREFLOP' ||
      this.street === 'FLOP' ||
      this.street === 'TURN' ||
      this.street === 'RIVER';

    if (handInProgress) {
      seat.status = 'FOLDED';
      seat.hasCards = false;
      seat.holeCards = null;
      seat.lastActionText = 'NEXT HAND';
    } else {
      seat.status = 'ACTIVE';
      seat.lastActionText = null;
    }

    this.addLog(
      'system',
      `${seat.name} rejoined with ${rebuyAmount} chips (-2 wins, rebuy #${seat.rebuys}).`
    );

    if (
      this.street === 'WAITING' &&
      this.handNumber >= 1 &&
      !this.isPaused &&
      this.getEligibleSeatsForHand().length >= 2
    ) {
      this.startNextHand();
    } else {
      this.callbacks.onStateChange?.();
    }

    return { ok: true };
  }

  startGame(requesterId: string): { ok: boolean; error?: string } {
    const requester = this.findSeatByPlayerId(requesterId);
    if (!requester || !requester.isHost) {
      return { ok: false, error: 'Only the host can start the game.' };
    }
    if (this.street !== 'WAITING') {
      return { ok: false, error: 'Game is already running.' };
    }
    if (this.getEligibleSeatsForHand().length < 2) {
      return { ok: false, error: 'Need at least 2 seated players with chips.' };
    }
    if (this.handNumber === 0) {
      this.initialBotCount = this.seats.filter((s) => s !== null && s.isBot).length;
    }
    this.isPaused = false;
    this.cardBackTheme = pickRandomCardBackTheme();
    this.startLevelTimer();
    this.startNextHand();
    return { ok: true };
  }

  restartGame(requesterId: string): { ok: boolean; error?: string } {
    const requester = this.findSeatByPlayerId(requesterId);
    if (!requester || !requester.isHost) {
      return { ok: false, error: 'Only the host can restart the game.' };
    }

    this.clearTimers();
    this.clearLevelTimer();

    // Reset blinds back to level 1
    this.currentLevelIndex = 0;
    this.pendingLevelAdvance = false;
    this.pausedLevelRemainingMs = null;
    const firstLevel = this.settings.blindLevels[0];
    if (firstLevel) {
      this.settings.smallBlind = firstLevel.smallBlind;
      this.settings.bigBlind = firstLevel.bigBlind;
    }

    // Reset table match & hand state while preserving all seated players in their seats
    this.isPaused = false;
    this.handNumber = 0;
    this.dealerSeatIndex = null;
    this.activeSeatIndex = null;
    this.potTotal = 0;
    this.pots = [];
    this.communityCards = [];
    this.currentBet = 0;
    this.minRaiseIncrement = this.settings.bigBlind;
    this.winners = [];
    this.matchWinners = [];
    this.showdownContenderIds.clear();
    this.allInEquityByPlayer.clear();
    this.isAllInRunout = false;
    this.hasBigThreatThisStreet = false;
    this.scaredFoldCommentedThisStreet = false;
    this.checkedCountThisStreet = 0;
    this.bustedTokens.clear();
    this.cardBackTheme = pickRandomCardBackTheme();

    for (const s of this.seats) {
      if (!s) continue;
      const wasSittingOut = s.status === 'SITTING_OUT';
      s.stack = this.settings.startingStack;
      s.wins = 0;
      s.rebuys = 0;
      s.currentBet = 0;
      s.totalHandBet = 0;
      s.status = wasSittingOut ? 'SITTING_OUT' : 'ACTIVE';
      s.hasCards = false;
      s.cardsRevealed = false;
      s.holeCards = null;
      s.hasActedThisStreet = false;
      s.preAction = null;
      s.lastActionText = wasSittingOut ? 'SITTING OUT' : null;
      s.isDealer = false;
      s.isSmallBlind = false;
      s.isBigBlind = false;
    }

    // Restore bots up to the initial bot count (preferring eliminated bots' seats/names, then fresh bot profiles)
    const previousEliminatedBots = [...this.eliminatedBots];
    this.eliminatedBots = [];
    const currentBotCount = this.seats.filter((s) => s !== null && s.isBot).length;
    const botsNeeded = Math.max(0, this.initialBotCount - currentBotCount);

    if (botsNeeded > 0) {
      const usedNames = new Set(this.getOccupiedSeats().map((s) => s.name));
      for (let i = 0; i < botsNeeded; i++) {
        const prevBot = previousEliminatedBots[i];
        const targetIdx =
          prevBot && this.seats[prevBot.seatIndex] === null
            ? prevBot.seatIndex
            : this.pickSpacedSeatIndex();
        if (targetIdx === -1) break;

        let botName: string;
        let avatarId: string;
        if (prevBot) {
          botName = prevBot.name;
          avatarId = prevBot.avatarId;
          if (usedNames.has(botName)) {
            this.botCounter += 1;
            botName = `${prevBot.name} ${this.botCounter}`;
          }
        } else {
          const profile =
            CLUB_BOT_PROFILES.find((p) => !usedNames.has(p.name)) ??
            CLUB_BOT_PROFILES[this.botCounter % CLUB_BOT_PROFILES.length];
          this.botCounter += 1;
          botName = usedNames.has(profile.name)
            ? `${profile.name} ${this.botCounter}`
            : profile.name;
          avatarId = profile.avatarId;
        }
        usedNames.add(botName);

        this.seats[targetIdx] = {
          seatIndex: targetIdx,
          playerId: `bot-${randomUUID()}`,
          sessionToken: `bot-token-${randomUUID()}`,
          name: botName,
          avatarId,
          stack: this.settings.startingStack,
          currentBet: 0,
          totalHandBet: 0,
          status: 'ACTIVE',
          wins: 0,
          rebuys: 0,
          isConnected: true,
          isHost: false,
          isBot: true,
          hasCards: false,
          cardsRevealed: false,
          holeCards: null,
          hasActedThisStreet: false,
          preAction: null,
          lastActionText: null,
          isDealer: false,
          isSmallBlind: false,
          isBigBlind: false,
          isVoiceJoined: false,
          isMuted: true,
        };
      }
    }

    this.addLog(
      'system',
      `Host restarted the game (fresh ${this.settings.startingStack} stacks, blinds ${this.settings.smallBlind}/${this.settings.bigBlind}).`
    );

    if (this.getEligibleSeatsForHand().length >= 2) {
      this.startLevelTimer();
      this.startNextHand();
    } else {
      this.street = 'WAITING';
      this.callbacks.onStateChange?.();
    }

    return { ok: true };
  }

  togglePause(requesterId: string): void {
    const requester = this.findSeatByPlayerId(requesterId);
    if (!requester || !requester.isHost) return;
    this.isPaused = !this.isPaused;
    this.addLog('system', this.isPaused ? 'Game paused by host.' : 'Game resumed by host.');
    if (this.isPaused) {
      if (this.levelDeadlineMs !== null) {
        this.pausedLevelRemainingMs = Math.max(1000, this.levelDeadlineMs - Date.now());
        this.clearLevelTimer();
      }
    } else if (this.pausedLevelRemainingMs !== null) {
      const remaining = this.pausedLevelRemainingMs;
      this.pausedLevelRemainingMs = null;
      this.startLevelTimer(remaining);
    }

    if (
      !this.isPaused &&
      this.street === 'WAITING' &&
      this.handNumber >= 1 &&
      this.getEligibleSeatsForHand().length >= 2
    ) {
      this.startNextHand();
    } else {
      this.callbacks.onStateChange?.();
    }
  }

  updateSettings(requesterId: string, partial: Partial<TableSettings>): void {
    const requester = this.findSeatByPlayerId(requesterId);
    if (!requester || !requester.isHost) return;
    if (!partial || typeof partial !== 'object') return;

    if (Array.isArray(partial.blindLevels) && partial.blindLevels.length > 0) {
      this.settings.blindLevels = normalizeBlindLevels(
        partial.blindLevels,
        this.settings.smallBlind,
        this.settings.bigBlind
      );
      this.currentLevelIndex = Math.min(
        this.currentLevelIndex,
        this.settings.blindLevels.length - 1
      );
      const activeLevel = this.settings.blindLevels[this.currentLevelIndex];
      this.settings.smallBlind = activeLevel.smallBlind;
      this.settings.bigBlind = activeLevel.bigBlind;
      this.pendingLevelAdvance = false;
      this.pausedLevelRemainingMs = null;
      if (this.handNumber >= 1 && !this.isPaused) {
        this.startLevelTimer();
      }
    } else {
      const nextSb =
        partial.smallBlind !== undefined
          ? parseStrictInt(partial.smallBlind, INPUT_LIMITS.MIN_SMALL_BLIND, INPUT_LIMITS.MAX_BLIND)
          : null;
      const nextBb =
        partial.bigBlind !== undefined
          ? parseStrictInt(partial.bigBlind, INPUT_LIMITS.MIN_BIG_BLIND, INPUT_LIMITS.MAX_BLIND)
          : null;
      if (nextSb !== null) {
        this.settings.smallBlind = nextSb;
      }
      if (nextBb !== null) {
        this.settings.bigBlind = Math.max(this.settings.smallBlind, nextBb);
      } else if (nextSb !== null && this.settings.bigBlind < nextSb) {
        this.settings.bigBlind = Math.max(INPUT_LIMITS.MIN_BIG_BLIND, nextSb);
      }
      if (this.settings.blindLevels[this.currentLevelIndex]) {
        this.settings.blindLevels[this.currentLevelIndex].smallBlind = this.settings.smallBlind;
        this.settings.blindLevels[this.currentLevelIndex].bigBlind = this.settings.bigBlind;
      }
    }

    if (partial.startingStack !== undefined) {
      const parsedStack = parseStrictInt(
        partial.startingStack,
        INPUT_LIMITS.MIN_STARTING_STACK,
        INPUT_LIMITS.MAX_STARTING_STACK
      );
      if (parsedStack !== null) {
        this.settings.startingStack = parsedStack;
      }
    }
    if (partial.turnTimerSeconds !== undefined) {
      const parsedTimer = parseStrictInt(
        partial.turnTimerSeconds,
        INPUT_LIMITS.MIN_TURN_TIMER_SECONDS,
        INPUT_LIMITS.MAX_TURN_TIMER_SECONDS
      );
      if (parsedTimer !== null) {
        this.settings.turnTimerSeconds = parsedTimer;
      }
    }
    if (typeof partial.crowdPack === 'string') {
      this.settings.crowdPack = resolveValidCrowdPack(partial.crowdPack);
    }
    if (typeof partial.botChatPack === 'string') {
      this.settings.botChatPack = resolveValidBotChatPack(partial.botChatPack);
    }
    if (partial.winningCountTarget !== undefined) {
      const parsedTarget = parseStrictInt(
        partial.winningCountTarget,
        0,
        INPUT_LIMITS.MAX_WINNING_COUNT_TARGET
      );
      if (parsedTarget !== null) {
        this.settings.winningCountTarget = parsedTarget;
      }
    }
    if (typeof partial.customRebuy === 'boolean') {
      this.settings.customRebuy = partial.customRebuy;
    }
    this.addLog(
      'system',
      `Host updated table settings (blinds ${this.settings.smallBlind}/${this.settings.bigBlind}, crowd: ${this.settings.crowdPack}, bots: ${this.settings.botChatPack}).`
    );
    this.callbacks.onStateChange?.();
  }

  hostGrantChips(requesterId: string, targetPlayerId: string, amount: number): void {
    const requester = this.findSeatByPlayerId(requesterId);
    if (!requester || !requester.isHost) return;
    const target = this.findSeatByPlayerId(targetPlayerId);
    const grant = parseStrictInt(amount, INPUT_LIMITS.MIN_REBUY_STACK, INPUT_LIMITS.MAX_REBUY_STACK);
    if (!target || grant === null) return;
    target.stack += grant;
    if (target.status === 'BUSTED') {
      target.status =
        this.street === 'WAITING' || this.street === 'SHOWDOWN' ? 'ACTIVE' : 'FOLDED';
    }
    this.addLog('system', `Host granted ${grant} chips to ${target.name}.`);
    this.callbacks.onStateChange?.();
  }

  private getDealtSeatsClockwise(fromSeatIndex: number): InternalSeat[] {
    const result: InternalSeat[] = [];
    for (let offset = 1; offset < 10; offset++) {
      const idx = (fromSeatIndex + offset) % 10;
      const s = this.seats[idx];
      if (s && s.stack > 0 && s.status !== 'SITTING_OUT') {
        result.push(s);
      }
    }
    return result;
  }

  private findNextActiveSeat(fromSeatIndex: number): InternalSeat | null {
    for (let offset = 1; offset <= 10; offset++) {
      const idx = (fromSeatIndex + offset) % 10;
      const s = this.seats[idx];
      if (s && s.status === 'ACTIVE') {
        return s;
      }
    }
    return null;
  }

  private getNonFoldedSeats(): InternalSeat[] {
    return this.seats.filter(
      (s): s is InternalSeat =>
        s !== null && s.hasCards && (s.status === 'ACTIVE' || s.status === 'ALL_IN')
    );
  }

  private getActiveSeats(): InternalSeat[] {
    return this.seats.filter(
      (s): s is InternalSeat => s !== null && s.status === 'ACTIVE'
    );
  }

  private commitChips(seat: InternalSeat, desiredDelta: number): number {
    const delta = Math.max(0, Math.min(desiredDelta, seat.stack));
    seat.stack -= delta;
    seat.currentBet += delta;
    seat.totalHandBet += delta;
    this.potTotal += delta;
    if (seat.stack === 0) {
      seat.status = 'ALL_IN';
    }
    return delta;
  }

  private drawCard(): Card {
    const card = this.deck[this.deckCursor];
    this.deckCursor += 1;
    return card;
  }

  startNextHand(): void {
    this.clearTimers();
    this.applyPendingLevelAdvance();

    // Remove busted bots so they free up their seat instead of rebuying
    for (const s of this.seats) {
      if (s && s.isBot && s.stack === 0) {
        this.eliminatedBots.push({
          seatIndex: s.seatIndex,
          name: s.name,
          avatarId: s.avatarId,
        });
        this.seats[s.seatIndex] = null;
        this.addLog('system', `${s.name} busted out and left the table.`);
      }
    }

    const eligible = this.getEligibleSeatsForHand();
    if (eligible.length < 2 || this.isPaused) {
      this.street = 'WAITING';
      this.activeSeatIndex = null;
      this.communityCards = [];
      this.pots = [];
      this.potTotal = 0;
      this.winners = [];
      this.callbacks.onStateChange?.();
      return;
    }

    this.handNumber += 1;
    // If play resumes after an elimination win (e.g., via rebuy or new player), clear the old elimination banner
    if (this.matchWinners.length > 0 && this.matchWinners[0].reason === 'elimination') {
      this.matchWinners = [];
    }
    this.callbacks.onHandStart?.({
      handNumber: this.handNumber,
      eligiblePlayers: eligible.length,
      smallBlind: this.settings.smallBlind,
      bigBlind: this.settings.bigBlind,
    });
    this.street = 'PREFLOP';
    this.potTotal = 0;
    this.pots = [];
    this.communityCards = [];
    this.winners = [];
    this.showdownContenderIds.clear();
    this.allInEquityByPlayer.clear();
    this.isAllInRunout = false;
    this.hasBigThreatThisStreet = false;
    this.scaredFoldCommentedThisStreet = false;
    this.checkedCountThisStreet = 0;
    this.currentBet = 0;
    this.minRaiseIncrement = this.settings.bigBlind;
    this.deck = createShuffledDeck();
    this.deckCursor = 0;

    // Reset all seats
    for (const s of this.seats) {
      if (!s) continue;
      s.currentBet = 0;
      s.totalHandBet = 0;
      s.hasCards = false;
      s.cardsRevealed = false;
      s.holeCards = null;
      s.hasActedThisStreet = false;
      s.preAction = null;
      s.isDealer = false;
      s.isSmallBlind = false;
      s.isBigBlind = false;
      if (s.stack === 0) {
        s.status = 'BUSTED';
        s.lastActionText = 'BUSTED';
      } else if (s.status === 'SITTING_OUT') {
        s.lastActionText = 'SITTING OUT';
      } else {
        s.status = 'ACTIVE';
        s.lastActionText = null;
      }
    }

    // Rotate dealer button
    if (this.dealerSeatIndex === null) {
      this.dealerSeatIndex = eligible[0].seatIndex;
    } else {
      const nextDealer = this.getDealtSeatsClockwise(this.dealerSeatIndex)[0];
      this.dealerSeatIndex = nextDealer.seatIndex;
    }

    const ordered = [
      this.seats[this.dealerSeatIndex]!,
      ...this.getDealtSeatsClockwise(this.dealerSeatIndex),
    ];

    const dealerSeat = ordered[0];
    dealerSeat.isDealer = true;

    let sbSeat: InternalSeat;
    let bbSeat: InternalSeat;
    let firstToAct: InternalSeat;

    if (ordered.length === 2) {
      // Heads-up: Dealer = SB, acts first pre-flop
      sbSeat = ordered[0];
      bbSeat = ordered[1];
      firstToAct = sbSeat;
    } else {
      sbSeat = ordered[1];
      bbSeat = ordered[2];
      firstToAct = ordered[3 % ordered.length];
    }

    sbSeat.isSmallBlind = true;
    bbSeat.isBigBlind = true;

    // Deal 2 hole cards to each player
    for (const s of ordered) {
      s.holeCards = [this.drawCard(), this.drawCard()];
      s.hasCards = true;
    }

    // Post blinds
    this.commitChips(sbSeat, this.settings.smallBlind);
    this.commitChips(bbSeat, this.settings.bigBlind);

    this.currentBet =
      ordered.length === 2
        ? Math.max(sbSeat.currentBet, bbSeat.currentBet)
        : this.settings.bigBlind;

    this.pots = [{ amount: this.potTotal, eligiblePlayerIds: ordered.map((s) => s.playerId) }];
    this.addLog(
      'system',
      `Hand #${this.handNumber} started (${this.settings.smallBlind}/${this.settings.bigBlind}).`
    );
    this.callbacks.onSfx?.('deal');

    // Immediate all-in blind runout check (e.g. Heads-up where BB is all-in <= SB)
    const activeSeats = this.getActiveSeats();
    const maxPosted = Math.max(...ordered.map((s) => s.currentBet));
    if (
      activeSeats.length < 2 &&
      activeSeats.every((s) => s.currentBet >= maxPosted)
    ) {
      this.returnUncalledBet();
      this.updatePotDisplay();
      this.startAllInRunout();
      return;
    }

    // Set active seat (skip if firstToAct went all-in posting blind)
    const actualFirst =
      firstToAct.status === 'ACTIVE'
        ? firstToAct
        : this.findNextActiveSeat(firstToAct.seatIndex);

    if (!actualFirst) {
      this.returnUncalledBet();
      this.updatePotDisplay();
      this.startAllInRunout();
      return;
    }

    this.setActiveSeat(actualFirst);
  }

  private setActiveSeat(seat: InternalSeat): void {
    this.clearTimers();
    this.activeSeatIndex = seat.seatIndex;
    this.callbacks.onSfx?.('turn');

    if (seat.isBot) {
      const delayMs = this.botActionMs ?? randomInt(650, 1250);
      this.callbacks.onStateChange?.();
      this.preActionTimer = setTimeout(() => {
        if (this.activeSeatIndex !== seat.seatIndex) return;
        const valid = this.getValidActionsForSeat(seat);
        if (!valid) return;
        const action = chooseBotAction(valid);
        this.handleAction(seat.playerId, action);
      }, delayMs);
      return;
    }

    if (seat.preAction) {
      const armed = seat.preAction;
      this.callbacks.onStateChange?.();
      this.preActionTimer = setTimeout(() => {
        this.executePreAction(seat, armed);
      }, this.preActionMs);
      return;
    }

    if (this.settings.turnTimerSeconds > 0) {
      this.turnDeadlineMs = Date.now() + this.settings.turnTimerSeconds * 1000;
      this.turnTimer = setTimeout(() => {
        this.handleTurnTimeout(seat.playerId);
      }, this.settings.turnTimerSeconds * 1000);
    }

    this.callbacks.onStateChange?.();
  }

  private executePreAction(seat: InternalSeat, armed: PreAction): void {
    if (this.activeSeatIndex !== seat.seatIndex || seat.preAction !== armed) return;
    seat.preAction = null;
    const toCall = Math.max(0, this.currentBet - seat.currentBet);

    if (armed.type === 'CHECK_FOLD') {
      this.handleAction(seat.playerId, { type: toCall === 0 ? 'CHECK' : 'FOLD' });
      return;
    }
    if (armed.type === 'FOLD') {
      this.handleAction(seat.playerId, { type: 'FOLD' });
      return;
    }
    if (armed.type === 'CHECK') {
      if (toCall === 0) {
        this.handleAction(seat.playerId, { type: 'CHECK' });
      } else {
        // Cancel and let player act manually
        this.setActiveSeat(seat);
      }
      return;
    }
    if (armed.type === 'CALL') {
      const actualCall = Math.min(toCall, seat.stack);
      if (armed.callAmount === actualCall) {
        this.handleAction(seat.playerId, { type: actualCall === 0 ? 'CHECK' : 'CALL' });
      } else {
        this.setActiveSeat(seat);
      }
    }
  }

  private handleTurnTimeout(playerId: string): void {
    const seat = this.findSeatByPlayerId(playerId);
    if (!seat || this.activeSeatIndex !== seat.seatIndex) return;

    const toCall = Math.max(0, this.currentBet - seat.currentBet);
    this.handleAction(playerId, { type: toCall === 0 ? 'CHECK' : 'FOLD' });

    if (!seat.isConnected && seat.stack > 0 && seat.status !== 'BUSTED') {
      seat.status = 'SITTING_OUT';
      seat.lastActionText = 'SITTING OUT';
      this.callbacks.onStateChange?.();
    }
  }

  setPreAction(playerId: string, preAction: PreAction | null): void {
    const seat = this.findSeatByPlayerId(playerId);
    if (!seat) return;
    const isBettingStreet =
      this.street === 'PREFLOP' ||
      this.street === 'FLOP' ||
      this.street === 'TURN' ||
      this.street === 'RIVER';

    if (!isBettingStreet || seat.status !== 'ACTIVE' || this.activeSeatIndex === seat.seatIndex) {
      return;
    }

    if (preAction === null) {
      seat.preAction = null;
      this.callbacks.onStateChange?.();
      return;
    }

    if (!preAction || typeof preAction !== 'object') return;
    if (preAction.type === 'CALL') {
      const toCall = Math.max(0, this.currentBet - seat.currentBet);
      seat.preAction = { type: 'CALL', callAmount: Math.min(toCall, seat.stack) };
    } else if (
      preAction.type === 'FOLD' ||
      preAction.type === 'CHECK_FOLD' ||
      preAction.type === 'CHECK'
    ) {
      seat.preAction = { type: preAction.type };
    } else {
      return;
    }

    this.callbacks.onStateChange?.();
  }

  getValidActionsForSeat(seat: InternalSeat): ValidActionsInfo | null {
    if (
      this.activeSeatIndex !== seat.seatIndex ||
      seat.status !== 'ACTIVE' ||
      this.street === 'WAITING' ||
      this.street === 'SHOWDOWN'
    ) {
      return null;
    }

    const otherActivePlayersCount = this.seats.filter(
      (s) => s !== null && s.playerId !== seat.playerId && s.status === 'ACTIVE'
    ).length;

    return computeValidActions({
      seatCurrentBet: seat.currentBet,
      seatStack: seat.stack,
      hasActedThisStreet: seat.hasActedThisStreet,
      tableCurrentBet: this.currentBet,
      minRaiseIncrement: this.minRaiseIncrement,
      potTotal: this.potTotal,
      bigBlind: this.settings.bigBlind,
      otherActivePlayersCount,
    });
  }

  handleAction(
    playerId: string,
    payload: PlayerActionPayload
  ): { ok: boolean; error?: string } {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, error: 'Invalid action payload.' };
    }
    const seat = this.findSeatByPlayerId(playerId);
    if (!seat || this.activeSeatIndex !== seat.seatIndex) {
      return { ok: false, error: 'It is not your turn.' };
    }
    const valid = this.getValidActionsForSeat(seat);
    if (!valid) {
      return { ok: false, error: 'No valid actions available.' };
    }

    if (payload.type === 'FOLD') {
      seat.status = 'FOLDED';
      seat.hasActedThisStreet = true;
      seat.preAction = null;
      seat.lastActionText = 'FOLD';
      this.addLog('action', `${seat.name} folded.`);
      if (this.hasBigThreatThisStreet && !this.scaredFoldCommentedThisStreet) {
        this.scaredFoldCommentedThisStreet = true;
        this.postCrowdReaction('scared-fold', { player: seat.name, botSeat: seat });
      }
      this.callbacks.onSfx?.('fold');
      this.afterPlayerAction();
      return { ok: true };
    }

    if (payload.type === 'CHECK') {
      if (!valid.canCheck) {
        return { ok: false, error: 'Cannot check when facing a bet.' };
      }
      seat.hasActedThisStreet = true;
      seat.preAction = null;
      seat.lastActionText = 'CHECK';
      this.checkedCountThisStreet += 1;
      this.addLog('action', `${seat.name} checked.`);
      this.callbacks.onSfx?.('check');
      this.afterPlayerAction();
      return { ok: true };
    }

    if (payload.type === 'CALL') {
      if (valid.canCheck) {
        return { ok: false, error: 'Nothing to call; check instead.' };
      }
      const paid = this.commitChips(seat, valid.callAmount);
      seat.hasActedThisStreet = true;
      seat.preAction = null;
      seat.lastActionText = seat.status === 'ALL_IN' ? `ALL-IN ${seat.currentBet}` : `CALL ${paid}`;
      this.addLog(
        'action',
        seat.status === 'ALL_IN' ? `${seat.name} called ${paid} (All-In).` : `${seat.name} called ${paid}.`
      );
      if (seat.status === 'ALL_IN' && !this.hasBigThreatThisStreet) {
        this.hasBigThreatThisStreet = true;
        this.postCrowdReaction('all-in', { player: seat.name, botSeat: seat });
      }
      this.callbacks.onSfx?.('chip');
      this.afterPlayerAction();
      return { ok: true };
    }

    if (payload.type === 'BET_OR_RAISE') {
      if (!valid.canBetOrRaise) {
        return { ok: false, error: 'Cannot bet or raise right now.' };
      }
      const targetBet = payload.amount;
      if (typeof targetBet !== 'number' || !Number.isSafeInteger(targetBet)) {
        return { ok: false, error: 'Bet amount must be an integer.' };
      }
      const isAllIn = targetBet === valid.maxBetTo;
      if (!isAllIn && (targetBet < valid.minBetTo || targetBet > valid.maxBetTo)) {
        return {
          ok: false,
          error: `Bet must be between ${valid.minBetTo} and ${valid.maxBetTo}.`,
        };
      }
      if (targetBet <= this.currentBet) {
        return { ok: false, error: 'Bet must exceed current bet.' };
      }

      const previousBet = this.currentBet;
      const raiseSize = targetBet - previousBet;
      const delta = targetBet - seat.currentBet;
      this.commitChips(seat, delta);

      const isFullRaise = raiseSize >= Math.max(this.minRaiseIncrement, this.settings.bigBlind);
      if (isFullRaise) {
        this.minRaiseIncrement = raiseSize;
        for (const other of this.seats) {
          if (other && other.playerId !== seat.playerId && other.status === 'ACTIVE') {
            other.hasActedThisStreet = false;
          }
        }
      }

      this.currentBet = targetBet;
      seat.hasActedThisStreet = true;
      seat.preAction = null;
      seat.lastActionText =
        seat.status === 'ALL_IN'
          ? `ALL-IN ${targetBet}`
          : previousBet === 0
            ? `BET ${targetBet}`
            : `RAISE ${targetBet}`;

      this.addLog(
        'action',
        seat.status === 'ALL_IN'
          ? `${seat.name} went All-In to ${targetBet}.`
          : previousBet === 0
            ? `${seat.name} bet ${targetBet}.`
            : `${seat.name} raised to ${targetBet}.`
      );

      const bigRaiseThreshold = (previousBet > 0 ? previousBet : this.settings.bigBlind) * 3;
      if (seat.status === 'ALL_IN') {
        this.hasBigThreatThisStreet = true;
        this.scaredFoldCommentedThisStreet = false;
        this.postCrowdReaction('all-in', { player: seat.name, botSeat: seat });
      } else if (targetBet >= bigRaiseThreshold) {
        this.hasBigThreatThisStreet = true;
        this.scaredFoldCommentedThisStreet = false;
        this.postCrowdReaction('big-raise', { player: seat.name, botSeat: seat });
      }

      this.invalidatePreActionsOnBetIncrease();
      this.callbacks.onSfx?.('chip');
      this.afterPlayerAction();
      return { ok: true };
    }

    return { ok: false, error: 'Unknown action.' };
  }

  private invalidatePreActionsOnBetIncrease(): void {
    for (const s of this.seats) {
      if (!s || !s.preAction) continue;
      if (s.preAction.type === 'CHECK') {
        s.preAction = null;
      } else if (s.preAction.type === 'CALL') {
        const needed = Math.min(Math.max(0, this.currentBet - s.currentBet), s.stack);
        if (s.preAction.callAmount !== needed) {
          s.preAction = null;
        }
      }
    }
  }

  /**
   * Returns any strictly uncalled chips when a betting round closes
   * (excess contributed by a sole non-folded highest bettor above the second-highest contributor).
   */
  private returnUncalledBet(): void {
    const contributors = this.seats.filter(
      (s): s is InternalSeat => s !== null && s.totalHandBet > 0
    );
    if (contributors.length === 0) return;

    const sorted = [...contributors].sort((a, b) => b.totalHandBet - a.totalHandBet);
    const highest = sorted[0];
    if (highest.status === 'FOLDED' || !highest.hasCards) return;

    const secondHighestBet = sorted.length > 1 ? sorted[1].totalHandBet : 0;
    const uncalled = highest.totalHandBet - secondHighestBet;
    if (uncalled <= 0) return;

    highest.stack += uncalled;
    highest.totalHandBet -= uncalled;
    highest.currentBet = Math.max(0, highest.currentBet - uncalled);
    this.potTotal = Math.max(0, this.potTotal - uncalled);
    if (highest.status === 'ALL_IN' && highest.stack > 0) {
      highest.status = 'ACTIVE';
    }
    this.addLog('system', `Uncalled bet (${uncalled}) returned to ${highest.name}.`);
  }

  /**
   * Updates `this.pots` after a street settles (or at showdown).
   * Only splits into Main / Side pots when an all-in has actually capped a pot;
   * otherwise keeps a single consolidated pot.
   */
  private updatePotDisplay(forceBuildSidePots = false): void {
    const nonFolded = this.getNonFoldedSeats();
    const hasAllIn = nonFolded.some((s) => s.status === 'ALL_IN');

    if (!forceBuildSidePots && !hasAllIn) {
      this.pots =
        this.potTotal > 0
          ? [{ amount: this.potTotal, eligiblePlayerIds: nonFolded.map((s) => s.playerId) }]
          : [];
      return;
    }

    const contributors = this.seats
      .filter((s): s is InternalSeat => s !== null && s.totalHandBet > 0)
      .map((s) => ({
        playerId: s.playerId,
        seatIndex: s.seatIndex,
        totalHandBet: s.totalHandBet,
        folded: s.status === 'FOLDED' || !s.hasCards,
      }));
    this.pots = buildSidePots(contributors);
  }

  private afterPlayerAction(): void {
    this.clearTimers();

    const nonFolded = this.getNonFoldedSeats();
    if (nonFolded.length === 1) {
      this.finishHandUncontested();
      return;
    }

    const activeSeats = this.getActiveSeats();
    const roundComplete = activeSeats.every(
      (s) => s.hasActedThisStreet && s.currentBet === this.currentBet
    );

    if (roundComplete) {
      if (this.currentBet === 0 && this.checkedCountThisStreet >= 2) {
        const checkedBots = this.getActiveSeats().filter(
          (s) => s.isBot && s.lastActionText === 'CHECK'
        );
        const randomBot =
          checkedBots.length > 0
            ? checkedBots[randomInt(0, checkedBots.length)]
            : null;
        this.postCrowdReaction('all-check', { botSeat: randomBot });
      }
      this.returnUncalledBet();
      this.updatePotDisplay();

      const remainingActive = this.getActiveSeats();
      // If no further betting is possible before RIVER, reveal remaining contenders' hole cards FIRST before dealing board cards!
      if (this.street !== 'RIVER' && remainingActive.length < 2 && !this.isAllInRunout) {
        this.startAllInRunout();
        return;
      }
      this.advanceStreet();
      return;
    }

    // While a betting round is still open, never invent mid-street side pots
    if (this.pots.length <= 1) {
      this.pots =
        this.potTotal > 0
          ? [{ amount: this.potTotal, eligiblePlayerIds: nonFolded.map((s) => s.playerId) }]
          : [];
    }

    const currentIdx = this.activeSeatIndex ?? 0;
    const nextSeat = this.findNextActiveSeat(currentIdx);
    if (!nextSeat) {
      this.returnUncalledBet();
      this.updatePotDisplay();
      if (this.street !== 'RIVER' && !this.isAllInRunout) {
        this.startAllInRunout();
        return;
      }
      this.advanceStreet();
      return;
    }

    this.setActiveSeat(nextSeat);
  }

  private advanceStreet(): void {
    this.clearTimers();
    this.activeSeatIndex = null;

    if (this.street === 'RIVER') {
      this.resolveShowdown();
      return;
    }

    // Reset per-street state
    this.currentBet = 0;
    this.minRaiseIncrement = this.settings.bigBlind;
    this.hasBigThreatThisStreet = false;
    this.scaredFoldCommentedThisStreet = false;
    this.checkedCountThisStreet = 0;
    for (const s of this.seats) {
      if (!s) continue;
      s.currentBet = 0;
      s.hasActedThisStreet = false;
      s.preAction = null;
      if (s.status === 'ACTIVE') {
        s.lastActionText = null;
      }
    }

    // Burn 1 card and deal next street
    this.drawCard();
    if (this.street === 'PREFLOP') {
      this.street = 'FLOP';
      this.communityCards.push(this.drawCard(), this.drawCard(), this.drawCard());
    } else if (this.street === 'FLOP') {
      this.street = 'TURN';
      this.communityCards.push(this.drawCard());
    } else if (this.street === 'TURN') {
      this.street = 'RIVER';
      this.communityCards.push(this.drawCard());
    }
    this.callbacks.onSfx?.('deal');

    const activeSeats = this.getActiveSeats();
    if (activeSeats.length < 2) {
      if (!this.isAllInRunout) {
        this.isAllInRunout = true;
        this.showdownContenderIds = new Set(this.getNonFoldedSeats().map((s) => s.playerId));
      }
      this.updateAllInEquity();
      this.callbacks.onStateChange?.();
      this.scheduleAllInRunout();
      return;
    }

    const dealerIdx = this.dealerSeatIndex ?? 0;
    const firstPostFlop = this.findNextActiveSeat(dealerIdx);
    if (!firstPostFlop) {
      if (!this.isAllInRunout) {
        this.isAllInRunout = true;
        this.showdownContenderIds = new Set(this.getNonFoldedSeats().map((s) => s.playerId));
      }
      this.updateAllInEquity();
      this.callbacks.onStateChange?.();
      this.scheduleAllInRunout();
      return;
    }

    this.setActiveSeat(firstPostFlop);
  }

  private updateAllInEquity(): void {
    const contenders = this.getNonFoldedSeats().filter(
      (s): s is InternalSeat & { holeCards: [Card, Card] } => s.holeCards !== null
    );
    if (!this.isAllInRunout || contenders.length < 2) {
      this.allInEquityByPlayer.clear();
      return;
    }
    this.allInEquityByPlayer = calculateAllInEquity(
      contenders.map((s) => ({ playerId: s.playerId, holeCards: s.holeCards })),
      this.communityCards
    );
  }

  private startAllInRunout(): void {
    this.clearTimers();
    this.activeSeatIndex = null;
    this.isAllInRunout = true;
    const nonFolded = this.getNonFoldedSeats();
    this.showdownContenderIds = new Set(nonFolded.map((s) => s.playerId));
    this.updateAllInEquity();
    this.callbacks.onStateChange?.();
    this.scheduleAllInRunout();
  }

  private scheduleAllInRunout(): void {
    this.clearTimers();
    this.phaseTimer = setTimeout(() => {
      if (this.street === 'RIVER') {
        this.resolveShowdown();
      } else {
        this.advanceStreet();
      }
    }, this.runoutMs);
  }

  private finishHandUncontested(): void {
    this.clearTimers();
    this.activeSeatIndex = null;
    this.street = 'SHOWDOWN';
    this.allInEquityByPlayer.clear();
    this.returnUncalledBet();

    const winner = this.getNonFoldedSeats()[0];
    this.pots =
      winner && this.potTotal > 0
        ? [{ amount: this.potTotal, eligiblePlayerIds: [winner.playerId] }]
        : [];
    if (winner) {
      winner.stack += this.potTotal;
      winner.wins += 1;
      this.winners = [
        {
          playerId: winner.playerId,
          playerName: winner.name,
          seatIndex: winner.seatIndex,
          amountWon: this.potTotal,
          handName: 'Everyone Folded',
          potIndex: 0,
        },
      ];
      this.addLog('win', `${winner.name} won ${this.potTotal} (everyone else folded).`);
      if (this.potTotal >= this.settings.bigBlind * 12) {
        this.postCrowdReaction('big-win', {
          player: winner.name,
          amount: this.potTotal,
          botSeat: winner,
        });
      }
      this.callbacks.onSfx?.('win');
    }

    this.markBustedSeats();
    this.checkMatchWinners();
    this.callbacks.onStateChange?.();
    this.scheduleBotCardReveals();
    this.scheduleNextHand();
  }

  private resolveShowdown(): void {
    this.clearTimers();
    this.activeSeatIndex = null;
    this.street = 'SHOWDOWN';
    this.allInEquityByPlayer.clear();
    this.returnUncalledBet();
    this.updatePotDisplay(true);

    const nonFolded = this.getNonFoldedSeats();
    this.showdownContenderIds = new Set(nonFolded.map((s) => s.playerId));
    const solvedHands = solvePlayerHands(
      nonFolded.map((s) => ({ playerId: s.playerId, holeCards: s.holeCards! })),
      this.communityCards
    );

    const seatByPlayer = new Map<string, InternalSeat>();
    const seatIdxByPlayer = new Map<string, number>();
    for (const s of nonFolded) {
      seatByPlayer.set(s.playerId, s);
      seatIdxByPlayer.set(s.playerId, s.seatIndex);
    }

    const handWinnerIds = new Set<string>();
    const rawEntries: { summary: HandWinnerSummary; isUncontestedSidePot: boolean }[] = [];
    const dealerIdx = this.dealerSeatIndex ?? 0;

    this.pots.forEach((pot, potIndex) => {
      if (pot.eligiblePlayerIds.length === 0) return;

      if (pot.eligiblePlayerIds.length === 1) {
        const onlyId = pot.eligiblePlayerIds[0];
        const seat = seatByPlayer.get(onlyId);
        if (seat) {
          seat.stack += pot.amount;
          if (nonFolded.length === 1) {
            handWinnerIds.add(onlyId);
          }
          rawEntries.push({
            summary: {
              playerId: seat.playerId,
              playerName: seat.name,
              seatIndex: seat.seatIndex,
              amountWon: pot.amount,
              handName: 'Uncontested Side Pot',
              potIndex,
            },
            isUncontestedSidePot: true,
          });
        }
        return;
      }

      const { winnerIds, handName } = determinePotWinners(pot.eligiblePlayerIds, solvedHands);
      const sortedWinners = sortWinnersClockwise(winnerIds, seatIdxByPlayer, dealerIdx);
      const baseShare = Math.floor(pot.amount / sortedWinners.length);
      const remainder = pot.amount % sortedWinners.length;

      sortedWinners.forEach((pid, idx) => {
        const seat = seatByPlayer.get(pid);
        if (!seat) return;
        const share = baseShare + (idx < remainder ? 1 : 0);
        seat.stack += share;
        handWinnerIds.add(pid);
        const solved = solvedHands.get(pid);
        rawEntries.push({
          summary: {
            playerId: seat.playerId,
            playerName: seat.name,
            seatIndex: seat.seatIndex,
            amountWon: share,
            handName,
            potIndex,
            winningCards: solved?.bestCards ?? [],
          },
          isUncontestedSidePot: false,
        });
      });
    });

    const uniqueWinnerIds = new Set(rawEntries.map((e) => e.summary.playerId));
    let summaries: HandWinnerSummary[];

    if (uniqueWinnerIds.size === 1 && rawEntries.length > 0) {
      // Single player swept all pots: combine into one summary & one log line
      const primary =
        rawEntries.find((e) => !e.isUncontestedSidePot)?.summary ?? rawEntries[0].summary;
      const totalWon = rawEntries.reduce((sum, e) => sum + e.summary.amountWon, 0);
      summaries = [
        {
          ...primary,
          amountWon: totalWon,
          potIndex: 0,
        },
      ];
      this.addLog('win', `${primary.playerName} won ${totalWon} with ${primary.handName}.`);
    } else {
      // Multiple players won (split pot or different players winning main/side pots): list separately
      summaries = rawEntries.map((e) => e.summary);
      for (const entry of rawEntries) {
        const s = entry.summary;
        if (entry.isUncontestedSidePot) {
          this.addLog('win', `${s.playerName} won ${s.amountWon} (uncontested side pot).`);
        } else if (this.pots.length > 1) {
          this.addLog(
            'win',
            `${s.playerName} won ${s.amountWon} (${s.potIndex === 0 ? 'Main Pot' : `Side Pot ${s.potIndex}`}) with ${s.handName}.`
          );
        } else {
          this.addLog('win', `${s.playerName} won ${s.amountWon} with ${s.handName}.`);
        }
      }
    }

    for (const pid of handWinnerIds) {
      const seat = seatByPlayer.get(pid);
      if (seat) {
        seat.wins += 1;
      }
    }

    this.winners = summaries;
    // Check if any player won a big pot (>= 12 * BB) across main/side pots
    const wonByPlayer = new Map<string, { seat: InternalSeat; name: string; total: number }>();
    for (const s of summaries) {
      if (s.handName === 'Uncalled Bet') continue;
      const winnerSeat = seatByPlayer.get(s.playerId);
      if (!winnerSeat) continue;
      const cur = wonByPlayer.get(s.playerId) ?? { seat: winnerSeat, name: s.playerName, total: 0 };
      cur.total += s.amountWon;
      wonByPlayer.set(s.playerId, cur);
    }
    let biggest: { seat: InternalSeat; name: string; total: number } | null = null;
    for (const entry of wonByPlayer.values()) {
      if (!biggest || entry.total > biggest.total) biggest = entry;
    }
    if (biggest && biggest.total >= this.settings.bigBlind * 12) {
      this.postCrowdReaction('big-win', {
        player: biggest.name,
        amount: biggest.total,
        botSeat: biggest.seat,
      });
    }
    this.callbacks.onSfx?.('win');
    this.markBustedSeats();
    this.checkMatchWinners();
    this.callbacks.onStateChange?.();
    this.scheduleBotCardReveals();
    this.scheduleNextHand();
  }

  private checkMatchWinners(): void {
    if (this.matchWinners.length > 0) return;

    const target = this.settings.winningCountTarget;
    if (target && target > 0) {
      const reached = this.seats.filter(
        (s): s is InternalSeat => s !== null && s.wins >= target
      );
      if (reached.length === 0) return;

      const now = Date.now();
      this.matchWinners = reached.map((s) => ({
        playerId: s.playerId,
        name: s.name,
        avatarId: s.avatarId,
        wins: s.wins,
        rebuys: s.rebuys,
        targetWins: target,
        reason: 'winning_count',
        stack: s.stack,
        announcedAt: now,
      }));
      const names = this.matchWinners.map((w) => w.name).join(' & ');
      this.addLog('win', `🏆 ${names} hit ${target} wins and claimed the WINNER badge! Play continues.`);
      return;
    }

    // Normal game: declare table winner when only one player has chips left and at least one opponent busted
    const seatsWithChips = this.seats.filter(
      (s): s is InternalSeat => s !== null && s.stack > 0
    );
    const bustedSeats = this.seats.filter(
      (s): s is InternalSeat => s !== null && s.stack === 0
    );
    if (seatsWithChips.length === 1 && bustedSeats.length >= 1) {
      const champ = seatsWithChips[0];
      this.matchWinners = [
        {
          playerId: champ.playerId,
          name: champ.name,
          avatarId: champ.avatarId,
          wins: champ.wins,
          rebuys: champ.rebuys,
          targetWins: 0,
          reason: 'elimination',
          stack: champ.stack,
          announcedAt: Date.now(),
        },
      ];
      this.addLog(
        'win',
        `🏆 ${champ.name} eliminated all opponents and won the table with ${champ.stack.toLocaleString()} chips!`
      );
    }
  }

  canSeatShowCards(seat: InternalSeat): boolean {
    return (
      this.street === 'SHOWDOWN' &&
      seat.hasCards &&
      seat.holeCards !== null &&
      !seat.cardsRevealed &&
      !this.showdownContenderIds.has(seat.playerId)
    );
  }

  showCards(playerId: string): { ok: boolean; error?: string } {
    const seat = this.findSeatByPlayerId(playerId);
    if (!seat || !this.canSeatShowCards(seat)) {
      return { ok: false, error: 'Cards cannot be shown right now.' };
    }
    seat.cardsRevealed = true;
    const suitSym: Record<string, string> = { s: '♠', h: '♥', d: '♦', c: '♣' };
    const fmt = (c: Card) => `${c[0] === 'T' ? '10' : c[0]}${suitSym[c[1]] ?? c[1]}`;
    this.addLog(
      'action',
      `${seat.name} showed ${fmt(seat.holeCards![0])} ${fmt(seat.holeCards![1])}.`
    );
    this.callbacks.onStateChange?.();
    return { ok: true };
  }

  private scheduleBotCardReveals(): void {
    for (const s of this.seats) {
      if (!s || !s.isBot || !this.canSeatShowCards(s)) continue;
      const isUncontestedWinner =
        this.winners.some((w) => w.playerId === s.playerId) && this.showdownContenderIds.size === 0;
      const showChance = isUncontestedWinner ? 45 : 22;
      if (randomInt(0, 100) < showChance) {
        const delay = this.botActionMs ?? randomInt(700, 1800);
        const timer = setTimeout(() => {
          this.showCards(s.playerId);
        }, delay);
        this.botRevealTimers.push(timer);
      }
    }
  }

  private markBustedSeats(): void {
    for (const s of this.seats) {
      if (s && s.stack === 0) {
        s.status = 'BUSTED';
        s.lastActionText = 'BUSTED';
      }
    }
  }

  private scheduleNextHand(): void {
    this.phaseTimer = setTimeout(() => {
      this.startNextHand();
    }, this.showdownMs);
  }

  getStateForPlayer(playerId: string | null): ClientTableState {
    const mySeat = playerId ? this.findSeatByPlayerId(playerId) : null;
    const isShowdown = this.street === 'SHOWDOWN';

    const sanitizedSeats: (SeatState | null)[] = this.seats.map((s) => {
      if (!s) return null;
      const isSelf = playerId !== null && s.playerId === playerId;
      const autoRevealed =
        (isShowdown || this.isAllInRunout) && this.showdownContenderIds.has(s.playerId);
      const showCards = s.holeCards !== null && (isSelf || s.cardsRevealed || autoRevealed);

      return {
        seatIndex: s.seatIndex,
        playerId: s.playerId,
        name: s.name,
        avatarId: s.avatarId,
        stack: s.stack,
        currentBet: s.currentBet,
        totalHandBet: s.totalHandBet,
        status: s.status,
        wins: s.wins,
        rebuys: s.rebuys,
        isConnected: s.isConnected,
        isHost: s.isHost,
        isBot: s.isBot,
        hasCards: s.hasCards,
        cardsRevealed: s.cardsRevealed,
        holeCards: showCards ? s.holeCards : null,
        allInEquity: this.allInEquityByPlayer.get(s.playerId) ?? null,
        lastActionText: s.lastActionText,
        isDealer: s.isDealer,
        isSmallBlind: s.isSmallBlind,
        isBigBlind: s.isBigBlind,
        isVoiceJoined: s.isVoiceJoined,
        isMuted: s.isMuted,
      };
    });

    return {
      roomId: this.roomId,
      settings: {
        ...this.settings,
        blindLevels: this.settings.blindLevels.map((l) => ({ ...l })),
      },
      isPaused: this.isPaused,
      street: this.street,
      handNumber: this.handNumber,
      potTotal: this.potTotal,
      pots: this.pots.map((p) => ({ ...p, eligiblePlayerIds: [...p.eligiblePlayerIds] })),
      communityCards: [...this.communityCards],
      seats: sanitizedSeats,
      dealerSeatIndex: this.dealerSeatIndex,
      activeSeatIndex: this.activeSeatIndex,
      turnDeadlineMs: this.turnDeadlineMs,
      currentLevelIndex: this.currentLevelIndex,
      levelDeadlineMs: this.levelDeadlineMs,
      currentBet: this.currentBet,
      minRaiseIncrement: this.minRaiseIncrement,
      myPlayerId: playerId,
      mySeatIndex: mySeat ? mySeat.seatIndex : null,
      myPreAction: mySeat ? mySeat.preAction : null,
      validActions: mySeat ? this.getValidActionsForSeat(mySeat) : null,
      myHandName:
        mySeat &&
        mySeat.hasCards &&
        mySeat.holeCards !== null &&
        (mySeat.status === 'ACTIVE' || mySeat.status === 'ALL_IN') &&
        this.street !== 'WAITING'
          ? describePlayerHand(mySeat.holeCards, this.communityCards)
          : null,
      canShowCards: mySeat ? this.canSeatShowCards(mySeat) : false,
      winners: [...this.winners],
      matchWinners: this.matchWinners.map((w) => ({ ...w })),
      logs: [...this.logs],
      chatMessages: [...this.chatMessages],
      iceServers: this.iceServers,
      cardBackTheme: this.cardBackTheme,
    };
  }
}
