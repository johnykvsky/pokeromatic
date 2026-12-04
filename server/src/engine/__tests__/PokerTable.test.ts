import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PokerTable } from '../PokerTable.js';

function createTestTable(settings = {}) {
  return new PokerTable({
    roomId: 'TEST01',
    settings: {
      smallBlind: 10,
      bigBlind: 20,
      startingStack: 1000,
      turnTimerSeconds: 0,
      ...settings,
    },
    timers: {
      showdownMs: 50,
      runoutMs: 20,
      preActionMs: 10,
    },
  });
}

describe('PokerTable', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stays in WAITING until host presses Start Game', () => {
    const table = createTestTable();
    table.seatPlayer({
      seatIndex: 0,
      playerId: 'p1',
      sessionToken: 't1',
      name: 'Alice',
      avatarId: 'fox',
      isHost: true,
    });
    table.seatPlayer({
      seatIndex: 1,
      playerId: 'p2',
      sessionToken: 't2',
      name: 'Bob',
      avatarId: 'wolf',
      isHost: false,
    });

    expect(table.street).toBe('WAITING');
    expect(table.handNumber).toBe(0);

    // Non-host cannot start
    expect(table.startGame('p2').ok).toBe(false);
    expect(table.street).toBe('WAITING');

    // Host starts
    expect(table.startGame('p1').ok).toBe(true);
    expect(table.street).toBe('PREFLOP');
    expect(table.handNumber).toBe(1);
    table.destroy();
  });

  it('enforces heads-up blind & turn order (Dealer=SB acts first pre-flop, BB first post-flop)', () => {
    const table = createTestTable();
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'fox', isHost: true });
    table.seatPlayer({ seatIndex: 3, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'wolf', isHost: false });
    table.startGame('p1');

    // Dealer = seat 0 (p1 = SB)
    expect(table.dealerSeatIndex).toBe(0);
    expect(table.activeSeatIndex).toBe(0); // SB acts first pre-flop
    expect(table.seats[0]?.isSmallBlind).toBe(true);
    expect(table.seats[3]?.isBigBlind).toBe(true);

    // SB calls, BB checks -> FLOP
    expect(table.handleAction('p1', { type: 'CALL' }).ok).toBe(true);
    expect(table.activeSeatIndex).toBe(3);
    expect(table.handleAction('p2', { type: 'CHECK' }).ok).toBe(true);

    expect(table.street).toBe('FLOP');
    expect(table.communityCards).toHaveLength(3);
    expect(table.activeSeatIndex).toBe(3); // BB acts first post-flop
    table.destroy();
  });

  it('keeps folded hole cards visible (only) to the folded player', () => {
    const table = createTestTable();
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'fox', isHost: true });
    table.seatPlayer({ seatIndex: 1, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'wolf', isHost: false });
    table.seatPlayer({ seatIndex: 2, playerId: 'p3', sessionToken: 't3', name: 'Carol', avatarId: 'owl', isHost: false });
    table.startGame('p1');

    // 3 players: seat 0 = D, seat 1 = SB, seat 2 = BB, first to act = seat 0 (p1)
    expect(table.activeSeatIndex).toBe(0);
    expect(table.handleAction('p1', { type: 'FOLD' }).ok).toBe(true);

    const stateForFolded = table.getStateForPlayer('p1');
    expect(stateForFolded.seats[0]?.status).toBe('FOLDED');
    expect(stateForFolded.seats[0]?.holeCards).toHaveLength(2);
    expect(stateForFolded.seats[1]?.holeCards).toBeNull();

    const stateForOpponent = table.getStateForPlayer('p2');
    expect(stateForOpponent.seats[0]?.status).toBe('FOLDED');
    expect(stateForOpponent.seats[0]?.holeCards).toBeNull();
    table.destroy();
  });

  it('handles pre-actions (CHECK_FOLD, CHECK cancellation, CALL cancellation, street clear)', () => {
    const table = createTestTable();
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'fox', isHost: true });
    table.seatPlayer({ seatIndex: 1, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'wolf', isHost: false });
    table.seatPlayer({ seatIndex: 2, playerId: 'p3', sessionToken: 't3', name: 'Carol', avatarId: 'owl', isHost: false });
    table.startGame('p1');

    // p1 (seat 0) is active. p3 (seat 2, BB) sets CHECK; p2 (seat 1) sets CALL 20.
    table.setPreAction('p3', { type: 'CHECK' });
    table.setPreAction('p2', { type: 'CALL', callAmount: 20 });
    expect(table.seats[2]?.preAction?.type).toBe('CHECK');
    expect(table.seats[1]?.preAction?.type).toBe('CALL');

    // p1 raises to 60 -> both CHECK and CALL 20 must cancel
    expect(table.handleAction('p1', { type: 'BET_OR_RAISE', amount: 60 }).ok).toBe(true);
    expect(table.seats[2]?.preAction).toBeNull();
    expect(table.seats[1]?.preAction).toBeNull();

    // p2 sets CHECK_FOLD while p2 is active? No, p2 is active now, so p3 sets CHECK_FOLD
    table.setPreAction('p3', { type: 'CHECK_FOLD' });
    expect(table.handleAction('p2', { type: 'CALL' }).ok).toBe(true);
    // Now it's p3's turn with CHECK_FOLD armed facing a bet -> should auto-fold after preActionMs
    vi.advanceTimersByTime(15);
    expect(table.seats[2]?.status).toBe('FOLDED');
    expect(table.street).toBe('FLOP');
    table.destroy();
  });

  it('gives +1 win to every winner in split pot / multi-pot and handles busted rebuy (max(startingStack, BB*10), -2 wins allowing negative)', () => {
    const table = createTestTable({ startingStack: 100 });
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'fox', isHost: true });
    table.seatPlayer({ seatIndex: 1, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'wolf', isHost: false });
    table.startGame('p1');

    // Force deterministic cards for a split pot on river
    table.seats[0]!.holeCards = ['As', 'Ks'];
    table.seats[1]!.holeCards = ['Ac', 'Kc'];

    // Override deck cards BEFORE the all-in call triggers FLOP synchronously
    const royalBoard = ['2c', 'Td', 'Jd', 'Qd', '3c', 'Kd', '4h', 'Ad'] as const;
    (table as unknown as { deck: string[]; deckCursor: number }).deck = [...royalBoard];
    (table as unknown as { deckCursor: number }).deckCursor = 0;

    // Both go all-in preflop -> both hole cards reveal IMMEDIATELY before community cards are dealt!
    expect(table.handleAction('p1', { type: 'BET_OR_RAISE', amount: 100 }).ok).toBe(true);
    expect(table.handleAction('p2', { type: 'CALL' }).ok).toBe(true);
    expect(table.communityCards).toHaveLength(0);
    expect(table.getStateForPlayer('p1').seats[1]?.holeCards).toEqual(['Ac', 'Kc']);
    expect(table.getStateForPlayer('p2').seats[0]?.holeCards).toEqual(['As', 'Ks']);

    // Advance runout timers (FLOP at 20ms, TURN at 40ms, RIVER at 60ms, SHOWDOWN at 80ms)
    vi.advanceTimersByTime(90);
    expect(table.street).toBe('SHOWDOWN');
    // Both split the pot -> BOTH get +1 win!
    expect(table.seats[0]?.wins).toBe(1);
    expect(table.seats[1]?.wins).toBe(1);

    // Now test bust & rebuy: give p2 0 stack -> BUSTED
    table.seats[1]!.stack = 0;
    table.seats[1]!.status = 'BUSTED';
    table.seats[1]!.wins = 5;

    // Reject rebuy if stack > 0
    expect(table.rebuy('p1').ok).toBe(false);

    // Update big blind to 50 with startingStack 100, then p2 rebuys -> max(100, 50 * 10) = 500, wins 5 - 2 = 3
    table.updateSettings('p1', { smallBlind: 25, bigBlind: 50 });
    expect(table.rebuy('p2').ok).toBe(true);
    expect(table.seats[1]?.stack).toBe(500);
    expect(table.seats[1]?.wins).toBe(3);

    // Raise startingStack to 1000: for BB=20, 50, 100 -> max(1000, BB*10) = 1000; for BB=200 -> 2000
    table.updateSettings('p1', { startingStack: 1000, smallBlind: 10, bigBlind: 20 });
    table.seats[1]!.stack = 0;
    table.seats[1]!.status = 'BUSTED';
    expect(table.rebuy('p2').ok).toBe(true);
    expect(table.seats[1]?.stack).toBe(1000);

    table.updateSettings('p1', { smallBlind: 25, bigBlind: 50 });
    table.seats[1]!.stack = 0;
    table.seats[1]!.status = 'BUSTED';
    expect(table.rebuy('p2').ok).toBe(true);
    expect(table.seats[1]?.stack).toBe(1000);

    table.updateSettings('p1', { smallBlind: 50, bigBlind: 100 });
    table.seats[1]!.stack = 0;
    table.seats[1]!.status = 'BUSTED';
    expect(table.rebuy('p2').ok).toBe(true);
    expect(table.seats[1]?.stack).toBe(1000);

    table.updateSettings('p1', { smallBlind: 100, bigBlind: 200 });
    table.seats[1]!.stack = 0;
    table.seats[1]!.status = 'BUSTED';
    expect(table.rebuy('p2').ok).toBe(true);
    expect(table.seats[1]?.stack).toBe(2000);

    // Rebuy when wins = 1 -> goes negative (-1), and another rebuy from 0 twice -> -4
    table.seats[1]!.stack = 0;
    table.seats[1]!.status = 'BUSTED';
    table.seats[1]!.wins = 1;
    expect(table.rebuy('p2').ok).toBe(true);
    expect(table.seats[1]?.wins).toBe(-1);

    table.seats[1]!.wins = 0;
    table.seats[1]!.stack = 0;
    table.seats[1]!.status = 'BUSTED';
    expect(table.rebuy('p2').ok).toBe(true);
    expect(table.seats[1]?.wins).toBe(-2);
    table.seats[1]!.stack = 0;
    table.seats[1]!.status = 'BUSTED';
    expect(table.rebuy('p2').ok).toBe(true);
    expect(table.seats[1]?.wins).toBe(-4);
    table.destroy();
  });

  it('handles mid-hand sitting and short-stack BB all-in blind runout', () => {
    const table = createTestTable({ startingStack: 1000 });
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'fox', isHost: true });
    table.seatPlayer({ seatIndex: 1, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'wolf', isHost: false });
    table.seats[1]!.stack = 5; // BB only has 5 chips (< SB 10)
    table.startGame('p1');

    // Heads-up where BB is all-in for 5 <= SB(10): immediate all-in runout
    expect(table.activeSeatIndex).toBeNull();
    // p3 sits mid-hand
    expect(
      table.seatPlayer({
        seatIndex: 2,
        playerId: 'p3',
        sessionToken: 't3',
        name: 'Carol',
        avatarId: 'owl',
        isHost: false,
      }).ok
    ).toBe(true);
    expect(table.seats[2]?.hasCards).toBe(false);
    expect(table.seats[2]?.status).toBe('FOLDED');

    vi.advanceTimersByTime(100);
    expect(table.street).toBe('SHOWDOWN');
    table.destroy();
  });

  it('advances blind levels on timer (applying mid-hand expiration at next hand)', () => {
    const table = createTestTable({
      blindLevels: [
        { smallBlind: 10, bigBlind: 20, durationMinutes: 1 },
        { smallBlind: 25, bigBlind: 50, durationMinutes: 2 },
        { smallBlind: 50, bigBlind: 100, durationMinutes: 0 },
      ],
    });
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'fox', isHost: true });
    table.seatPlayer({ seatIndex: 1, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'wolf', isHost: false });
    table.startGame('p1');

    expect(table.currentLevelIndex).toBe(0);
    expect(table.settings.smallBlind).toBe(10);
    expect(table.settings.bigBlind).toBe(20);
    expect(table.levelDeadlineMs).not.toBeNull();

    // Advance 60s mid-hand -> blinds stay 10/20 during current hand
    vi.advanceTimersByTime(60_000);
    expect(table.currentLevelIndex).toBe(0);
    expect(table.settings.bigBlind).toBe(20);

    // Finish hand -> next hand deals with Level 2 (25/50)
    expect(table.handleAction('p1', { type: 'FOLD' }).ok).toBe(true);
    vi.advanceTimersByTime(60);
    expect(table.currentLevelIndex).toBe(1);
    expect(table.settings.smallBlind).toBe(25);
    expect(table.settings.bigBlind).toBe(50);
    expect(table.levelDeadlineMs).not.toBeNull();
    table.destroy();
  });

  it('seats bots, plays bot turns automatically, and removes busted bots to free their seat', () => {
    const table = new PokerTable({
      roomId: 'BOT01',
      settings: { smallBlind: 10, bigBlind: 20, startingStack: 1000, turnTimerSeconds: 0 },
      timers: { showdownMs: 50, runoutMs: 20, preActionMs: 10, botActionMs: 15 },
    });
    table.seatPlayer({
      seatIndex: 0,
      playerId: 'human',
      sessionToken: 'ht1',
      name: 'Host',
      avatarId: 'baron',
      isHost: true,
    });
    expect(table.addBot().ok).toBe(true);
    expect(table.addBot().ok).toBe(true);
    const bots = table.getOccupiedSeats().filter((s) => s.isBot);
    expect(bots).toHaveLength(2);
    expect(table.seats[5]?.isBot).toBe(true);
    expect(table.seats[3]?.isBot).toBe(true);

    expect(table.startGame('human').ok).toBe(true);
    // 3 players: seat 0 = D (human acts first pre-flop). Human folds -> bots act automatically!
    expect(table.activeSeatIndex).toBe(0);
    expect(table.handleAction('human', { type: 'FOLD' }).ok).toBe(true);

    // Advance timers enough for bots to complete the hand automatically
    vi.advanceTimersByTime(500);
    expect(table.handNumber).toBeGreaterThanOrEqual(1);

    // Simulate bot busting -> bot quits and frees its seat before next hand
    const bot1 = bots[0];
    bot1.stack = 0;
    bot1.status = 'BUSTED';
    table.startNextHand();
    expect(table.seats[bot1.seatIndex]).toBeNull();
    table.destroy();
  });

  it('seats initial bots evenly around the table instead of left-to-right', () => {
    const expectedLayouts: Record<number, number[]> = {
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

    for (const [countStr, expectedSeats] of Object.entries(expectedLayouts)) {
      const count = Number(countStr);
      const table = createTestTable();
      table.seatPlayer({
        seatIndex: 0,
        playerId: 'host',
        sessionToken: 'ht',
        name: 'Host',
        avatarId: 'baron',
        isHost: true,
      });

      expect(table.addBots(count)).toBe(count);
      const botSeats = table
        .getOccupiedSeats()
        .filter((s) => s.isBot)
        .map((s) => s.seatIndex);
      expect(botSeats).toEqual(expectedSeats);
      table.destroy();
    }
  });

  it('picks the most open seat around the table when adding bots incrementally', () => {
    const table = createTestTable();
    table.seatPlayer({
      seatIndex: 0,
      playerId: 'host',
      sessionToken: 'ht',
      name: 'Host',
      avatarId: 'baron',
      isHost: true,
    });

    // Adding 2 bots initially places them at 3 and 7 (triangle with host at 0)
    expect(table.addBots(2)).toBe(2);
    expect(table.seats[3]?.isBot).toBe(true);
    expect(table.seats[7]?.isBot).toBe(true);

    // Adding one more bot via addBot() should sit directly across at seat 5 (biggest gap)
    expect(table.addBot().ok).toBe(true);
    expect(table.seats[5]?.isBot).toBe(true);

    // Adding remaining bots fills the table without errors until full
    for (let i = 0; i < 6; i++) {
      expect(table.addBot().ok).toBe(true);
    }
    expect(table.getOccupiedSeats()).toHaveLength(10);
    expect(table.addBot().ok).toBe(false);
    table.destroy();
  });

  it('allows showing cards after folding or winning uncontested, but not when already shown at showdown', () => {
    const table = createTestTable();
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'baron', isHost: true });
    table.seatPlayer({ seatIndex: 1, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'whisky', isHost: false });
    table.startGame('p1');

    // p1 folds -> uncontested win for p2 (SHOWDOWN)
    expect(table.handleAction('p1', { type: 'FOLD' }).ok).toBe(true);
    expect(table.street).toBe('SHOWDOWN');

    // Before showing: neither player sees the other's cards, and BOTH can show!
    expect(table.getStateForPlayer('p1').canShowCards).toBe(true);
    expect(table.getStateForPlayer('p2').canShowCards).toBe(true);
    expect(table.getStateForPlayer('p1').seats[1]?.holeCards).toBeNull();
    expect(table.getStateForPlayer('p2').seats[0]?.holeCards).toBeNull();

    // p1 (folded) shows cards -> p2 can now see p1's cards
    expect(table.showCards('p1').ok).toBe(true);
    expect(table.getStateForPlayer('p2').seats[0]?.holeCards).toHaveLength(2);
    expect(table.getStateForPlayer('p2').seats[0]?.cardsRevealed).toBe(true);
    expect(table.getStateForPlayer('p1').canShowCards).toBe(false);

    // p2 (uncontested winner) shows cards -> p1 can now see p2's cards
    expect(table.showCards('p2').ok).toBe(true);
    expect(table.getStateForPlayer('p1').seats[1]?.holeCards).toHaveLength(2);
    expect(table.getStateForPlayer('p1').seats[1]?.cardsRevealed).toBe(true);

    // Next hand: both go all-in to real 2-player showdown -> cards auto-revealed, canShowCards === false
    vi.advanceTimersByTime(60);
    expect(table.handNumber).toBe(2);
    const firstId = table.seats[table.activeSeatIndex!]!.playerId;
    const secondId = firstId === 'p1' ? 'p2' : 'p1';
    expect(table.handleAction(firstId, { type: 'BET_OR_RAISE', amount: table.seats.find((s) => s?.playerId === firstId)!.stack + table.seats.find((s) => s?.playerId === firstId)!.currentBet }).ok).toBe(true);
    expect(table.handleAction(secondId, { type: 'CALL' }).ok).toBe(true);
    vi.advanceTimersByTime(100);
    expect(table.street).toBe('SHOWDOWN');
    expect(table.getStateForPlayer('p1').canShowCards).toBe(false);
    expect(table.getStateForPlayer('p2').canShowCards).toBe(false);
    expect(table.showCards('p1').ok).toBe(false);
    table.destroy();
  });

  it('reports exact 5 winningCards including normalized Ace on wheel straight (A-2-3-4-5)', () => {
    const table = createTestTable({ startingStack: 100 });
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'baron', isHost: true });
    table.seatPlayer({ seatIndex: 1, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'whisky', isHost: false });
    table.startGame('p1');

    // p1 holds As + Kh (only As plays in wheel straight A-2-3-4-5!)
    table.seats[0]!.holeCards = ['As', 'Kh'];
    table.seats[1]!.holeCards = ['Qd', 'Jc'];

    const boardDeck = ['9c', '2d', '3c', '4h', '8c', '5s', '7d', 'Td'] as const;
    (table as unknown as { deck: string[]; deckCursor: number }).deck = [...boardDeck];
    (table as unknown as { deckCursor: number }).deckCursor = 0;

    expect(table.handleAction('p1', { type: 'BET_OR_RAISE', amount: 100 }).ok).toBe(true);
    expect(table.handleAction('p2', { type: 'CALL' }).ok).toBe(true);
    vi.advanceTimersByTime(100);

    expect(table.street).toBe('SHOWDOWN');
    expect(table.winners).toHaveLength(1);
    expect(table.winners[0].playerId).toBe('p1');
    const winCards = new Set(table.winners[0].winningCards ?? []);
    expect(winCards.size).toBe(5);
    expect(winCards.has('As')).toBe(true); // Normalized from pokersolver '1s'
    expect(winCards.has('Kh')).toBe(false); // Unused hole card NOT highlighted
    expect(winCards.has('2d')).toBe(true);
    expect(winCards.has('3c')).toBe(true);
    expect(winCards.has('4h')).toBe(true);
    expect(winCards.has('5s')).toBe(true);
    table.destroy();
  });

  it('never creates side pots during normal non-all-in betting mid-street', () => {
    const table = createTestTable({ startingStack: 1000 });
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'baron', isHost: true });
    table.seatPlayer({ seatIndex: 3, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'whisky', isHost: false });
    table.seatPlayer({ seatIndex: 7, playerId: 'p3', sessionToken: 't3', name: 'Carol', avatarId: 'cigar', isHost: false });
    table.startGame('p1');

    // Preflop: p1 raises to 60 before SB (p2=10) and BB (p3=20) act -> must stay a single pot!
    expect(table.handleAction('p1', { type: 'BET_OR_RAISE', amount: 60 }).ok).toBe(true);
    expect(table.potTotal).toBe(90);
    expect(table.pots).toHaveLength(1);
    expect(table.pots[0].amount).toBe(90);

    // SB calls 60 -> still single pot before BB acts
    expect(table.handleAction('p2', { type: 'CALL' }).ok).toBe(true);
    expect(table.potTotal).toBe(140);
    expect(table.pots).toHaveLength(1);

    // BB calls 60 -> FLOP with single pot of 180
    expect(table.handleAction('p3', { type: 'CALL' }).ok).toBe(true);
    expect(table.street).toBe('FLOP');
    expect(table.pots).toHaveLength(1);
    expect(table.pots[0].amount).toBe(180);

    // On FLOP, p2 bets 50 before p3 and p1 act -> still single pot!
    expect(table.handleAction('p2', { type: 'BET_OR_RAISE', amount: 50 }).ok).toBe(true);
    expect(table.potTotal).toBe(230);
    expect(table.pots).toHaveLength(1);
    expect(table.pots[0].amount).toBe(230);
    table.destroy();
  });

  it('returns uncalled all-in excess immediately and only displays real side pots once streets settle', () => {
    // 1) Heads-up unequal all-in: deep stack shoves 1000, short stack calls 200 -> 800 returned immediately, single pot of 400
    const hu = createTestTable({ startingStack: 1000 });
    hu.seatPlayer({ seatIndex: 0, playerId: 'deep', sessionToken: 't1', name: 'Deep', avatarId: 'baron', isHost: true });
    hu.seatPlayer({ seatIndex: 5, playerId: 'short', sessionToken: 't2', name: 'Short', avatarId: 'whisky', isHost: false });
    hu.seats[5]!.stack = 200;
    hu.startGame('deep');

    expect(hu.handleAction('deep', { type: 'BET_OR_RAISE', amount: 1000 }).ok).toBe(true);
    expect(hu.handleAction('short', { type: 'CALL' }).ok).toBe(true);

    // Uncalled 800 returned immediately before runout finishes; no fake Side 1 pot
    expect(hu.seats[0]!.stack).toBe(800);
    expect(hu.seats[0]!.status).toBe('ACTIVE');
    expect(hu.potTotal).toBe(400);
    expect(hu.pots).toHaveLength(1);
    expect(hu.pots[0]).toEqual({ amount: 400, eligiblePlayerIds: ['deep', 'short'] });
    vi.advanceTimersByTime(100);
    expect(hu.street).toBe('SHOWDOWN');
    expect((hu.seats[0]!.stack ?? 0) + (hu.seats[5]!.stack ?? 0)).toBe(1200);
    hu.destroy();

    // 2) 3-way with short stack all-in (100) + 2 deep stacks (1000, 1000) creating a genuine Side 1 pot on the flop
    const threeWay = createTestTable({ startingStack: 1000 });
    threeWay.seatPlayer({ seatIndex: 0, playerId: 'short', sessionToken: 't1', name: 'Short', avatarId: 'baron', isHost: true });
    threeWay.seatPlayer({ seatIndex: 3, playerId: 'b', sessionToken: 't2', name: 'Bob', avatarId: 'whisky', isHost: false });
    threeWay.seatPlayer({ seatIndex: 7, playerId: 'c', sessionToken: 't3', name: 'Carol', avatarId: 'cigar', isHost: false });
    threeWay.seats[0]!.stack = 100;
    threeWay.startGame('short');

    // Preflop: short shoves 100, b calls 100, c calls 100 -> single pot of 300 (no side pot yet!)
    expect(threeWay.handleAction('short', { type: 'BET_OR_RAISE', amount: 100 }).ok).toBe(true);
    expect(threeWay.handleAction('b', { type: 'CALL' }).ok).toBe(true);
    expect(threeWay.handleAction('c', { type: 'CALL' }).ok).toBe(true);
    expect(threeWay.street).toBe('FLOP');
    expect(threeWay.pots).toHaveLength(1);
    expect(threeWay.pots[0].amount).toBe(300);

    // Flop: b bets 50 while c has not acted -> still single pot until c acts!
    expect(threeWay.handleAction('b', { type: 'BET_OR_RAISE', amount: 50 }).ok).toBe(true);
    expect(threeWay.pots).toHaveLength(1);

    // c calls 50 -> flop settles -> NOW real Main (300) + Side 1 (100) appear!
    expect(threeWay.handleAction('c', { type: 'CALL' }).ok).toBe(true);
    expect(threeWay.street).toBe('TURN');
    expect(threeWay.pots).toEqual([
      { amount: 300, eligiblePlayerIds: ['short', 'b', 'c'] },
      { amount: 100, eligiblePlayerIds: ['b', 'c'] },
    ]);

    // Turn: b bets 80, c folds -> uncalled 80 returned to b immediately, board runs out, chips conserved (2100)
    expect(threeWay.handleAction('b', { type: 'BET_OR_RAISE', amount: 80 }).ok).toBe(true);
    expect(threeWay.handleAction('c', { type: 'FOLD' }).ok).toBe(true);
    expect(threeWay.potTotal).toBe(400);
    expect(threeWay.seats[3]!.stack).toBe(850); // 1000 - 100 (preflop) - 50 (flop); 80 returned!
    // River at 20ms, Showdown at 40ms (before next hand at 90ms)
    vi.advanceTimersByTime(45);
    expect(threeWay.street).toBe('SHOWDOWN');
    const totalChips =
      threeWay.seats[0]!.stack + threeWay.seats[3]!.stack + threeWay.seats[7]!.stack;
    expect(totalChips).toBe(2100);
    threeWay.destroy();
  });

  it('tracks rebuy counter (including bust-and-resit) and declares match winner when winningCountTarget is reached', () => {
    const table = createTestTable({ startingStack: 1000, winningCountTarget: 3 });
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'baron', isHost: true });
    table.seatPlayer({ seatIndex: 5, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'whisky', isHost: false });

    expect(table.seats[0]!.rebuys).toBe(0);
    expect(table.seats[5]!.rebuys).toBe(0);
    expect(table.matchWinners).toHaveLength(0);

    table.startGame('p1');

    // Hand 1: p1 folds -> p2 wins (wins = 1)
    expect(table.handleAction('p1', { type: 'FOLD' }).ok).toBe(true);
    expect(table.seats[5]!.wins).toBe(1);
    expect(table.matchWinners).toHaveLength(0);

    // Simulate p2 busting and rebuying -> wins drops from 1 -> -1, rebuys becomes 1
    table.seats[5]!.stack = 0;
    table.seats[5]!.status = 'BUSTED';
    expect(table.rebuy('p2').ok).toBe(true);
    expect(table.seats[5]!.wins).toBe(-1);
    expect(table.seats[5]!.rebuys).toBe(1);

    // Simulate p2 busting, leaving, and re-sitting -> rebuy penalty persists (wins -1 -> -3, rebuys = 2)
    table.seats[5]!.stack = 0;
    table.seats[5]!.status = 'BUSTED';
    table.removePlayer('p2');
    expect(
      table.seatPlayer({
        seatIndex: 5,
        playerId: 'p2',
        sessionToken: 't2',
        name: 'Bob',
        avatarId: 'whisky',
        isHost: false,
      }).ok
    ).toBe(true);
    expect(table.seats[5]!.wins).toBe(-3);
    expect(table.seats[5]!.rebuys).toBe(2);
    expect(table.seats[5]!.stack).toBe(1000);

    // Give p2 2 wins so the next win reaches target (3)
    table.seats[5]!.wins = 2;
    vi.advanceTimersByTime(60); // Hand 2 starts
    expect(table.handNumber).toBe(2);

    // Whoever acts first folds -> ensure p2 wins Hand 2
    if (table.activeSeatIndex === 0) {
      expect(table.handleAction('p1', { type: 'FOLD' }).ok).toBe(true);
    } else {
      expect(table.handleAction('p2', { type: 'CALL' }).ok).toBe(true);
      expect(table.handleAction('p1', { type: 'FOLD' }).ok).toBe(true);
    }

    expect(table.seats[5]!.wins).toBe(3);
    expect(table.matchWinners).toHaveLength(1);
    expect(table.matchWinners[0]).toMatchObject({
      playerId: 'p2',
      name: 'Bob',
      avatarId: 'whisky',
      wins: 3,
      rebuys: 2,
      targetWins: 3,
    });
    expect(table.matchWinners[0].announcedAt).toBeGreaterThan(0);

    // Exposed in client state too
    const state = table.getStateForPlayer('p1');
    expect(state.seats[0]!.rebuys).toBe(0);
    expect(state.seats[5]!.rebuys).toBe(2);
    expect(state.matchWinners).toHaveLength(1);
    expect(state.matchWinners[0].name).toBe('Bob');

    // Game continues seamlessly into Hand 3 while keeping the winner badge intact
    vi.advanceTimersByTime(60);
    expect(table.handNumber).toBe(3);
    expect(table.street).toBe('PREFLOP');
    expect(table.matchWinners).toHaveLength(1);
    expect(table.matchWinners[0].playerId).toBe('p2');
    table.destroy();
  });

  it('allows host to restart game keeping seats while resetting stacks, blinds, wins, rebuys, and match winner', () => {
    const table = createTestTable({
      startingStack: 1000,
      winningCountTarget: 2,
      blindLevels: [
        { smallBlind: 10, bigBlind: 20, durationMinutes: 1 },
        { smallBlind: 50, bigBlind: 100, durationMinutes: 0 },
      ],
    });
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'baron', isHost: true });
    table.seatPlayer({ seatIndex: 3, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'whisky', isHost: false });
    table.seatPlayer({ seatIndex: 7, playerId: 'p3', sessionToken: 't3', name: 'Carol', avatarId: 'cigar', isHost: false });
    table.startGame('p1');

    // Advance blind level to Level 2 (50/100) and simulate wins, rebuys, and match winner
    vi.advanceTimersByTime(60_000);
    table.seats[0]!.wins = 1;
    table.seats[3]!.wins = 1;
    table.seats[3]!.rebuys = 3;
    table.seats[7]!.wins = 1;
    table.seats[7]!.rebuys = 1;
    // Finish hand: p1 & p2 fold -> p3 wins (reaches 2 wins -> triggers matchWinner!), Level 2 applies on next hand
    expect(table.handleAction('p1', { type: 'FOLD' }).ok).toBe(true);
    expect(table.handleAction('p2', { type: 'FOLD' }).ok).toBe(true);
    expect(table.matchWinners).toHaveLength(1);
    vi.advanceTimersByTime(60);
    expect(table.currentLevelIndex).toBe(1);
    expect(table.settings.bigBlind).toBe(100);

    // Also simulate a busted seat right before restart
    table.seats[7]!.stack = 0;
    table.seats[7]!.status = 'BUSTED';

    // Non-host cannot restart
    expect(table.restartGame('p2').ok).toBe(false);

    // Host restarts game
    expect(table.restartGame('p1').ok).toBe(true);

    // Same seats preserved (0, 3, 7)
    expect(table.seats[0]?.playerId).toBe('p1');
    expect(table.seats[3]?.playerId).toBe('p2');
    expect(table.seats[7]?.playerId).toBe('p3');

    // Blinds, hand counter, matchWinners, wins, rebuys, and stacks reset cleanly
    expect(table.currentLevelIndex).toBe(0);
    expect(table.settings.smallBlind).toBe(10);
    expect(table.settings.bigBlind).toBe(20);
    expect(table.handNumber).toBe(1);
    expect(table.street).toBe('PREFLOP');
    expect(table.matchWinners).toHaveLength(0);

    for (const idx of [0, 3, 7]) {
      const seat = table.seats[idx]!;
      expect(seat.wins).toBe(0);
      expect(seat.rebuys).toBe(0);
      expect(seat.stack + seat.currentBet).toBe(1000);
      expect(seat.status).toBe('ACTIVE');
    }
    table.destroy();
  });

  it('exposes local myHandName and live allInEquity percentages across all-in runout streets', () => {
    const table = createTestTable({ startingStack: 100 });
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'baron', isHost: true });
    table.seatPlayer({ seatIndex: 5, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'whisky', isHost: false });
    table.startGame('p1');

    table.seats[0]!.holeCards = ['As', 'Ah'];
    table.seats[5]!.holeCards = ['Ks', 'Kh'];

    // Before all-in: myHandName shows Pair of Aces, allInEquity is null
    const preState = table.getStateForPlayer('p1');
    expect(preState.myHandName).toBe("Pair, A's");
    expect(preState.seats[0]!.allInEquity).toBeNull();
    expect(preState.seats[5]!.allInEquity).toBeNull();

    // Deterministic board: burn 2c, flop 7d 9s Jc, burn 3h, turn 4d, burn 5c, river 6s -> AA holds 100% on river
    const boardDeck = ['2c', '7d', '9s', 'Jc', '3h', '4d', '5c', '6s'] as const;
    (table as unknown as { deck: string[]; deckCursor: number }).deck = [...boardDeck];
    (table as unknown as { deckCursor: number }).deckCursor = 0;

    expect(table.handleAction('p1', { type: 'BET_OR_RAISE', amount: 100 }).ok).toBe(true);
    expect(table.handleAction('p2', { type: 'CALL' }).ok).toBe(true);

    // Preflop all-in runout: AA vs KK (~82% / 18%)
    const preRunout = table.getStateForPlayer('p1');
    expect(preRunout.seats[0]!.allInEquity).toBeGreaterThanOrEqual(78);
    expect(preRunout.seats[0]!.allInEquity! + preRunout.seats[5]!.allInEquity!).toBe(100);

    // Flop dealt (20ms): AA vs KK on 7d 9s Jc (~91% / 9%)
    vi.advanceTimersByTime(20);
    const flopRunout = table.getStateForPlayer('p1');
    expect(flopRunout.street).toBe('FLOP');
    expect(flopRunout.seats[0]!.allInEquity).toBeGreaterThanOrEqual(89);
    expect(flopRunout.seats[0]!.allInEquity! + flopRunout.seats[5]!.allInEquity!).toBe(100);

    // Turn dealt (40ms): AA vs KK on 7d 9s Jc 4d -> exact 95% / 5%
    vi.advanceTimersByTime(20);
    const turnRunout = table.getStateForPlayer('p1');
    expect(turnRunout.street).toBe('TURN');
    expect(turnRunout.seats[0]!.allInEquity).toBe(95);
    expect(turnRunout.seats[5]!.allInEquity).toBe(5);

    // River dealt (60ms): AA holds -> exact 100% / 0%
    vi.advanceTimersByTime(20);
    const riverRunout = table.getStateForPlayer('p1');
    expect(riverRunout.street).toBe('RIVER');
    expect(riverRunout.seats[0]!.allInEquity).toBe(100);
    expect(riverRunout.seats[5]!.allInEquity).toBe(0);

    // Showdown (80ms): equity clears
    vi.advanceTimersByTime(20);
    const showdownState = table.getStateForPlayer('p1');
    expect(showdownState.street).toBe('SHOWDOWN');
    expect(showdownState.seats[0]!.allInEquity).toBeNull();
    expect(showdownState.seats[5]!.allInEquity).toBeNull();
    table.destroy();
  });

  it('combines main + side pot wins into one entry when one player sweeps all pots, and lists separately when different players win', () => {
    const setupThreeWay = (
      hands: { short: [string, string]; b: [string, string]; c: [string, string] }
    ) => {
      const table = createTestTable({ startingStack: 500 });
      table.seatPlayer({ seatIndex: 0, playerId: 'short', sessionToken: 't1', name: 'Short', avatarId: 'baron', isHost: true });
      table.seatPlayer({ seatIndex: 3, playerId: 'b', sessionToken: 't2', name: 'Bob', avatarId: 'whisky', isHost: false });
      table.seatPlayer({ seatIndex: 7, playerId: 'c', sessionToken: 't3', name: 'Carol', avatarId: 'cigar', isHost: false });
      table.seats[0]!.stack = 100;
      table.seats[3]!.stack = 300;
      table.seats[7]!.stack = 300;
      table.startGame('short');

      table.seats[0]!.holeCards = hands.short as ['As', 'Ah'];
      table.seats[3]!.holeCards = hands.b as ['Ks', 'Kh'];
      table.seats[7]!.holeCards = hands.c as ['Qs', 'Qh'];

      // Dry board: burn 2c, flop 7d 9s Jc, burn 3h, turn 4d, burn 5c, river 6s
      const boardDeck = ['2c', '7d', '9s', 'Jc', '3h', '4d', '5c', '6s'] as const;
      (table as unknown as { deck: string[]; deckCursor: number }).deck = [...boardDeck];
      (table as unknown as { deckCursor: number }).deckCursor = 0;

      // All three all-in: Main Pot = 300 (short, b, c), Side Pot 1 = 400 (b, c)
      expect(table.handleAction('short', { type: 'BET_OR_RAISE', amount: 100 }).ok).toBe(true);
      expect(table.handleAction('b', { type: 'BET_OR_RAISE', amount: 300 }).ok).toBe(true);
      expect(table.handleAction('c', { type: 'CALL' }).ok).toBe(true);
      vi.advanceTimersByTime(85);
      expect(table.street).toBe('SHOWDOWN');
      return table;
    };

    // 1) Bob (AA) sweeps both Main (300) and Side 1 (400) -> 1 combined winner & 1 win log for 700!
    const sweep = setupThreeWay({
      short: ['Qh', 'Qd'],
      b: ['As', 'Ah'],
      c: ['Ks', 'Kh'],
    });
    expect(sweep.winners).toHaveLength(1);
    expect(sweep.winners[0].playerId).toBe('b');
    expect(sweep.winners[0].amountWon).toBe(700);
    const sweepPotWinLogs = sweep.logs.filter(
      (l) => l.type === 'win' && !l.text.startsWith('🏆')
    );
    expect(sweepPotWinLogs).toHaveLength(1);
    expect(sweepPotWinLogs[0].text).toContain('Bob won 700');
    expect(sweepPotWinLogs[0].text).not.toContain('Side Pot');
    expect(sweep.matchWinners).toHaveLength(1);
    expect(sweep.matchWinners[0]).toMatchObject({ playerId: 'b', reason: 'elimination', stack: 700 });
    sweep.destroy();

    // 2) Short (AA) wins Main (300), Bob (KK) wins Side 1 (400) -> 2 separate winners & 2 win logs!
    const split = setupThreeWay({
      short: ['As', 'Ah'],
      b: ['Ks', 'Kh'],
      c: ['Qh', 'Qd'],
    });
    expect(split.winners).toHaveLength(2);
    expect(split.winners[0]).toMatchObject({ playerId: 'short', amountWon: 300, potIndex: 0 });
    expect(split.winners[1]).toMatchObject({ playerId: 'b', amountWon: 400, potIndex: 1 });
    const splitWinLogs = split.logs.filter((l) => l.type === 'win');
    expect(splitWinLogs).toHaveLength(2);
    expect(splitWinLogs[0].text).toContain('Main Pot');
    expect(splitWinLogs[1].text).toContain('Side Pot 1');
    split.destroy();
  });

  it('enforces customRebuy setting and strictly validates custom rebuy stack integers', () => {
    // 1) customRebuy disabled by default: custom amount is ignored and default formula applies
    const standardTable = createTestTable({ startingStack: 1000, smallBlind: 10, bigBlind: 20 });
    expect(standardTable.settings.customRebuy).toBe(false);
    standardTable.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'fox', isHost: true });
    standardTable.seatPlayer({ seatIndex: 1, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'baron', isHost: false });
    standardTable.seats[1]!.stack = 0;
    standardTable.seats[1]!.status = 'BUSTED';
    expect(standardTable.rebuy('p2', 99999).ok).toBe(true);
    expect(standardTable.seats[1]!.stack).toBe(1000);

    // Host can enable customRebuy via updateSettings; invalid settings are ignored
    standardTable.updateSettings('p1', {
      customRebuy: true,
      turnTimerSeconds: 45.7 as unknown as number,
    });
    expect(standardTable.settings.customRebuy).toBe(true);
    expect(standardTable.settings.turnTimerSeconds).toBe(0); // float rejected

    // 2) customRebuy enabled: accepts valid integer (number or digits-only string), rejects invalid input
    const table = createTestTable({
      startingStack: 1000,
      smallBlind: 10,
      bigBlind: 20,
      customRebuy: true,
    });
    expect(table.settings.customRebuy).toBe(true);
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'fox', isHost: true });
    table.seatPlayer({ seatIndex: 1, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'baron', isHost: false });

    table.seats[1]!.stack = 0;
    table.seats[1]!.status = 'BUSTED';

    expect(table.rebuy('p2', 'abc').ok).toBe(false);
    expect(table.rebuy('p2', '500.5').ok).toBe(false);
    expect(table.rebuy('p2', 500.5).ok).toBe(false);
    expect(table.rebuy('p2', '1e4').ok).toBe(false);
    expect(table.rebuy('p2', 0).ok).toBe(false);
    expect(table.rebuy('p2', -500).ok).toBe(false);
    expect(table.rebuy('p2', 99_999_999).ok).toBe(false);
    expect(table.seats[1]!.stack).toBe(0);
    expect(table.seats[1]!.rebuys).toBe(0);

    expect(table.rebuy('p2', 3500).ok).toBe(true);
    expect(table.seats[1]!.stack).toBe(3500);
    expect(table.seats[1]!.rebuys).toBe(1);
    expect(table.seats[1]!.wins).toBe(-2);

    // Digits-only string also parses cleanly to integer
    table.seats[1]!.stack = 0;
    table.seats[1]!.status = 'BUSTED';
    expect(table.rebuy('p2', '2250').ok).toBe(true);
    expect(table.seats[1]!.stack).toBe(2250);
    expect(table.seats[1]!.rebuys).toBe(2);

    // hostGrantChips rejects floats and out-of-range amounts
    table.hostGrantChips('p1', 'p2', 100.5);
    expect(table.seats[1]!.stack).toBe(2250);
    table.hostGrantChips('p1', 'p2', 500);
    expect(table.seats[1]!.stack).toBe(2750);

    standardTable.destroy();
    table.destroy();
  });

  it('declares elimination match winner in a normal game when all opponents bust, and clears it if play resumes via rebuy', () => {
    const table = createTestTable({ startingStack: 100, winningCountTarget: 0 });
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'baron', isHost: true });
    table.seatPlayer({ seatIndex: 5, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'whisky', isHost: false });
    table.startGame('p1');

    // Rig hole cards and board (burn + flop + burn + turn + burn + river) so Alice's aces always beat Bob's kings
    table.seats[0]!.holeCards = ['As', 'Ah'];
    table.seats[5]!.holeCards = ['Ks', 'Kh'];
    const deck = (table as unknown as { deck: string[]; deckCursor: number });
    deck.deck = ['3c', '2c', '5d', '8h', '4c', 'Jc', '6d', '9s'];
    deck.deckCursor = 0;

    // Both players go all-in preflop
    expect(table.handleAction('p1', { type: 'BET_OR_RAISE', amount: 100 }).ok).toBe(true);
    expect(table.handleAction('p2', { type: 'CALL' }).ok).toBe(true);

    // Advance through runout to showdown
    vi.advanceTimersByTime(100);
    expect(table.street).toBe('SHOWDOWN');
    expect(table.seats[0]!.stack).toBe(200);
    expect(table.seats[5]!.stack).toBe(0);
    expect(table.seats[5]!.status).toBe('BUSTED');

    expect(table.matchWinners).toHaveLength(1);
    expect(table.matchWinners[0]).toMatchObject({
      playerId: 'p1',
      name: 'Alice',
      avatarId: 'baron',
      wins: 1,
      rebuys: 0,
      targetWins: 0,
      reason: 'elimination',
      stack: 200,
    });
    expect(table.matchWinners[0].announcedAt).toBeGreaterThan(0);

    // After showdown timer, table waits because only 1 player has chips; winner stays displayed
    vi.advanceTimersByTime(100);
    expect(table.street).toBe('WAITING');
    expect(table.matchWinners).toHaveLength(1);

    // If Bob rebuys, Hand 2 begins and the previous elimination winner clears for the new round
    expect(table.rebuy('p2').ok).toBe(true);
    expect(table.street).toBe('PREFLOP');
    expect(table.handNumber).toBe(2);
    expect(table.matchWinners).toHaveLength(0);

    table.destroy();
  });

  it('does not declare elimination winner when another player still has chips or when winningCountTarget is active', () => {
    const table = createTestTable({ startingStack: 100, winningCountTarget: 0 });
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'baron', isHost: true });
    table.seatPlayer({ seatIndex: 3, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'whisky', isHost: false });
    table.seatPlayer({ seatIndex: 7, playerId: 'p3', sessionToken: 't3', name: 'Carol', avatarId: 'cigar', isHost: false });
    table.setSitOut('p3', true); // Sitting out, but still has 100 chips!
    table.startGame('p1');

    table.seats[0]!.holeCards = ['As', 'Ah'];
    table.seats[3]!.holeCards = ['Ks', 'Kh'];
    const deck = (table as unknown as { deck: string[]; deckCursor: number });
    deck.deck = ['3c', '2c', '5d', '8h', '4c', 'Jc', '6d', '9s'];
    deck.deckCursor = 0;

    expect(table.handleAction('p1', { type: 'BET_OR_RAISE', amount: 100 }).ok).toBe(true);
    expect(table.handleAction('p2', { type: 'CALL' }).ok).toBe(true);
    vi.advanceTimersByTime(100);

    expect(table.seats[3]!.status).toBe('BUSTED');
    expect(table.matchWinners).toHaveLength(0);
    table.destroy();
  });

  it('restores eliminated bots along with all current players when host plays again in a regular game', () => {
    const table = createTestTable({ startingStack: 100, winningCountTarget: 0 });
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'baron', isHost: true });
    expect(table.addBots(2)).toBe(2);

    const initialBots = table.seats
      .filter((s): s is NonNullable<typeof s> => s !== null && s.isBot)
      .map((b) => ({ seatIndex: b.seatIndex, name: b.name, avatarId: b.avatarId }));
    expect(initialBots).toHaveLength(2);

    table.startGame('p1');

    // Bust both bots on Hand 1: simulate both bots ending with 0 chips and Alice with 300
    const bot1 = table.seats[initialBots[0].seatIndex]!;
    const bot2 = table.seats[initialBots[1].seatIndex]!;
    table.seats[0]!.holeCards = ['As', 'Ah'];
    bot1.holeCards = ['Ks', 'Kh'];
    bot2.holeCards = ['Qs', 'Qh'];
    const deck = (table as unknown as { deck: string[]; deckCursor: number });
    deck.deck = ['3c', '2c', '5d', '8h', '4c', 'Jc', '6d', '9s'];
    deck.deckCursor = 0;

    // Drive all three players all-in by acting in turn order
    let safety = 0;
    while (table.street === 'PREFLOP' && table.activeSeatIndex !== null && safety++ < 10) {
      const actor = table.seats[table.activeSeatIndex]!;
      const valid = table.getStateForPlayer(actor.playerId).validActions!;
      if (valid.canBetOrRaise) {
        table.handleAction(actor.playerId, { type: 'BET_OR_RAISE', amount: valid.maxBetTo });
      } else {
        table.handleAction(actor.playerId, { type: 'CALL' });
      }
    }

    // Complete runout to showdown -> both bots busted, Alice wins by elimination
    vi.advanceTimersByTime(100);
    expect(table.street).toBe('SHOWDOWN');
    expect(table.matchWinners).toHaveLength(1);
    expect(table.matchWinners[0]).toMatchObject({ playerId: 'p1', reason: 'elimination', stack: 300 });

    // Showdown timer fires -> busted bots are removed from seats and table enters WAITING
    vi.advanceTimersByTime(100);
    expect(table.street).toBe('WAITING');
    expect(table.seats.filter((s) => s !== null && s.isBot)).toHaveLength(0);

    // Host clicks Play Again (restartGame) -> both eliminated bots are restored with fresh stacks and Hand #1 begins
    expect(table.restartGame('p1').ok).toBe(true);
    expect(table.handNumber).toBe(1);
    expect(table.street).toBe('PREFLOP');
    expect(table.matchWinners).toHaveLength(0);

    const restoredBots = table.seats.filter((s): s is NonNullable<typeof s> => s !== null && s.isBot);
    expect(restoredBots).toHaveLength(2);
    for (const orig of initialBots) {
      const restored = table.seats[orig.seatIndex];
      expect(restored).not.toBeNull();
      expect(restored!.isBot).toBe(true);
      expect(restored!.name).toBe(orig.name);
      expect(restored!.avatarId).toBe(orig.avatarId);
      expect(restored!.stack + restored!.currentBet).toBe(100);
    }

    // If a human takes one of the busted bot's seats before Play Again, the bot moves to another open seat
    // Bust bots again and seat a human at bot 0's seat before restarting
    table.seats[initialBots[0].seatIndex]!.stack = 0;
    table.seats[initialBots[1].seatIndex]!.stack = 0;
    table.startNextHand(); // removes both busted bots, enters WAITING
    expect(table.seats[initialBots[0].seatIndex]).toBeNull();
    expect(
      table.seatPlayer({
        seatIndex: initialBots[0].seatIndex,
        playerId: 'p2',
        sessionToken: 't2',
        name: 'Human Guest',
        avatarId: 'fox',
        isHost: false,
      }).ok
    ).toBe(true);
    expect(table.restartGame('p1').ok).toBe(true);
    expect(table.seats[initialBots[0].seatIndex]!.playerId).toBe('p2');
    expect(table.seats.filter((s) => s !== null && s.isBot)).toHaveLength(2);
    expect(table.seats.filter((s) => s !== null)).toHaveLength(4);

    // Even if a bot was kicked/removed mid-game (not just busted), restart still tops up to initialBotCount (2)
    const oneBot = table.seats.find((s) => s !== null && s.isBot)!;
    table.removePlayer(oneBot.playerId);
    expect(table.seats.filter((s) => s !== null && s.isBot)).toHaveLength(1);
    expect(table.restartGame('p1').ok).toBe(true);
    expect(table.seats.filter((s) => s !== null && s.isBot)).toHaveLength(2);

    table.destroy();
  });

  it('restores initial number of bots on restart even in winning-count mode', () => {
    const table = createTestTable({ startingStack: 100, winningCountTarget: 5 });
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'baron', isHost: true });
    expect(table.addBots(3)).toBe(3);
    table.startGame('p1');

    // Remove 2 bots (one busted, one left) leaving only 1 bot seated
    const bots = table.seats.filter((s): s is NonNullable<typeof s> => s !== null && s.isBot);
    bots[0].stack = 0;
    table.removePlayer(bots[1].playerId);
    table.startNextHand(); // removes busted bot[0]
    expect(table.seats.filter((s) => s !== null && s.isBot)).toHaveLength(1);

    // Restarting restores back to the initial 3 bots
    expect(table.restartGame('p1').ok).toBe(true);
    expect(table.seats.filter((s) => s !== null && s.isBot)).toHaveLength(3);
    expect(table.seats.filter((s) => s !== null)).toHaveLength(4);
    table.destroy();
  });
});
