export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'T' | 'J' | 'Q' | 'K' | 'A';
export type Suit = 's' | 'h' | 'd' | 'c';
export type Card = `${Rank}${Suit}`;

export type CardBackTheme = 'navy' | 'burgundy' | 'obsidian';

export type Street = 'WAITING' | 'PREFLOP' | 'FLOP' | 'TURN' | 'RIVER' | 'SHOWDOWN';

export type PlayerStatus = 'ACTIVE' | 'FOLDED' | 'ALL_IN' | 'SITTING_OUT' | 'BUSTED';

export type PreActionType = 'FOLD' | 'CHECK_FOLD' | 'CHECK' | 'CALL';

export interface PreAction {
  type: PreActionType;
  /** Required when type === 'CALL'; invalidated if required call amount changes */
  callAmount?: number;
}

export interface BlindLevel {
  smallBlind: number;
  bigBlind: number;
  /** Minutes before advancing to next level (0 = stay on this level) */
  durationMinutes: number;
}

export interface TableSettings {
  smallBlind: number;       // default: 10
  bigBlind: number;         // default: 20
  startingStack: number;    // default: 1000
  turnTimerSeconds: number; // default: 30 (0 = disabled)
  blindLevels: BlindLevel[]; // up to 10 levels
  crowdPack: string;        // folder name under ./messages/crowd (default: 'standard')
  botChatPack: string;      // folder name under ./messages/bot-chat (default: 'standard')
  winningCountTarget: number; // 0 = endless session; >= 1 = first player to hit target wins
  customRebuy: boolean;     // default: false; when true, busted players can enter their own rebuy stack
}

export interface MessagePacksResponse {
  crowd: string[];
  botChat: string[];
}

export interface BetPreset {
  id: 'min' | 'x2' | 'x3' | 'pot' | 'allIn';
  label: string;
  /** Total street bet amount this preset sets (NOT delta) */
  amount: number;
  disabled: boolean;
}

export interface ValidActionsInfo {
  canFold: boolean;
  canCheck: boolean;
  /** Additional chips needed to call (0 when canCheck is true) */
  callAmount: number;
  canBetOrRaise: boolean;
  /** false => "Bet", true => "Raise" */
  isRaise: boolean;
  /** Minimum total street bet when betting/raising */
  minBetTo: number;
  /** Maximum total street bet (currentBet + stack = All-In) */
  maxBetTo: number;
  presets: BetPreset[];
}

export interface SeatState {
  seatIndex: number;               // 0..9
  playerId: string;
  name: string;
  avatarId: string;
  stack: number;
  currentBet: number;              // Chips committed on current street
  totalHandBet: number;            // Chips committed across entire hand
  status: PlayerStatus;
  wins: number;                    // Session win counter (visible to all)
  rebuys: number;                  // Session rebuy counter (hidden in UI when 0)
  isConnected: boolean;
  isHost: boolean;
  isBot: boolean;
  hasCards: boolean;               // True if dealt cards this hand (even if hidden)
  cardsRevealed: boolean;          // True when player voluntarily revealed cards after hand end
  /**
   * SECURITY RULE:
   * - Populated for the requesting player's own seat EVEN WHEN status === 'FOLDED'
   * - Populated for other seats ONLY during SHOWDOWN if status !== 'FOLDED' (2+ contenders) OR cardsRevealed === true
   * - Otherwise MUST be null
   */
  holeCards: [Card, Card] | null;
  /** Live win/tie equity percentage (0..100) during an all-in runout, otherwise null */
  allInEquity: number | null;
  lastActionText: string | null;   // e.g. 'CHECK', 'CALL 40', 'RAISE 120', 'FOLD', 'ALL-IN'
  isDealer: boolean;
  isSmallBlind: boolean;
  isBigBlind: boolean;
  isVoiceJoined: boolean;
  isMuted: boolean;
}

export interface PotDisplay {
  amount: number;
  eligiblePlayerIds: string[];
}

export interface HandWinnerSummary {
  playerId: string;
  playerName: string;
  seatIndex: number;
  amountWon: number;
  handName: string; // e.g., "Two Pair, Kings & Tens" or "Everyone Folded"
  potIndex: number; // 0 = Main Pot, 1+ = Side Pot
  winningCards?: Card[]; // Exact 5 cards forming this winner's best hand at showdown
}

export type MatchWinReason = 'winning_count' | 'elimination';

export interface MatchWinner {
  playerId: string;
  name: string;
  avatarId: string;
  wins: number;
  rebuys: number;
  targetWins: number;
  reason: MatchWinReason;
  stack?: number;
  announcedAt: number;
}

export interface ActionLogEntry {
  id: string;
  timestamp: number;
  type: 'system' | 'action' | 'win' | 'chat';
  text: string;
  senderName?: string;
}

export interface ChatMessage {
  id: string;
  timestamp: number;
  senderId: string;
  senderName: string;
  avatarId: string;
  text: string;
  isCrowd?: boolean;
}

export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

/** Platform-agnostic WebRTC payloads (avoids requiring browser DOM lib in server/shared) */
export interface RtcSdpPayload {
  type: 'offer' | 'answer' | 'pranswer' | 'rollback';
  sdp?: string;
}

export interface RtcIcePayload {
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
}

export interface ClientTableState {
  roomId: string;
  settings: TableSettings;
  isPaused: boolean;
  street: Street;
  handNumber: number;
  potTotal: number;
  pots: PotDisplay[];
  communityCards: Card[];
  seats: (SeatState | null)[];     // Always length 10
  dealerSeatIndex: number | null;
  activeSeatIndex: number | null;
  turnDeadlineMs: number | null;   // Server epoch ms when current turn expires
  currentLevelIndex: number;       // 0-based index into settings.blindLevels
  levelDeadlineMs: number | null;  // Server epoch ms when next blind level triggers
  currentBet: number;
  minRaiseIncrement: number;
  myPlayerId: string | null;
  mySeatIndex: number | null;
  myPreAction: PreAction | null;
  validActions: ValidActionsInfo | null;
  /** Friendly description of local player's current made hand (e.g. "Two Pair, A's & K's") */
  myHandName: string | null;
  canShowCards: boolean;           // True during SHOWDOWN if local player can voluntarily reveal hidden cards
  winners: HandWinnerSummary[];
  matchWinners: MatchWinner[];     // Populated when winningCountTarget is hit or all opponents are eliminated
  logs: ActionLogEntry[];          // Last 100 entries
  chatMessages: ChatMessage[];     // Last 100 player chat messages
  iceServers: IceServerConfig[];
  cardBackTheme: CardBackTheme;
}
