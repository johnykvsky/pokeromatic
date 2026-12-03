import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  listBotChatPacks,
  listCrowdPacks,
  loadBotChatLines,
  loadCrowdLines,
  type CrowdEvent,
} from '../crowdBot.js';
import { PokerTable } from '../PokerTable.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MESSAGES_ROOT = path.resolve(__dirname, '../../../../messages');

describe('Crowd & Bot chat reactions', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads valid reaction lines from all 5 crowd JSON files and all 6 bot-chat JSON files', () => {
    const crowdPacks = listCrowdPacks();
    const botPacks = listBotChatPacks();
    expect(crowdPacks[0]).toBe('none');
    expect(botPacks[0]).toBe('none');
    expect(crowdPacks).toContain('standard');
    expect(botPacks).toContain('standard');

    const events: CrowdEvent[] = ['all-in', 'big-raise', 'scared-fold', 'all-check', 'big-win'];
    for (const ev of events) {
      expect(loadCrowdLines(ev, 'none')).toHaveLength(0);
      expect(loadBotChatLines(ev, 'none')).toHaveLength(0);
      expect(loadCrowdLines(ev, 'standard').length).toBeGreaterThanOrEqual(10);
      expect(loadBotChatLines(ev, 'standard').length).toBeGreaterThanOrEqual(10);
    }
    expect(loadBotChatLines('opponent-all-in', 'none')).toHaveLength(0);
    expect(loadBotChatLines('opponent-all-in', 'standard').length).toBeGreaterThanOrEqual(10);
  });

  it('posts crowd comments on all 5 triggers when roll succeeds and respects 0% suppression', () => {
    const table = new PokerTable({
      roomId: 'CROWD1',
      settings: { smallBlind: 10, bigBlind: 20, startingStack: 1000, turnTimerSeconds: 0 },
      timers: {
        showdownMs: 50,
        runoutMs: 20,
        preActionMs: 10,
        crowdChanceOverride: 100,
        crowdCooldownMs: 0,
      },
    });
    table.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'baron', isHost: true });
    table.seatPlayer({ seatIndex: 1, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'whisky', isHost: false });
    table.seatPlayer({ seatIndex: 2, playerId: 'p3', sessionToken: 't3', name: 'Carol', avatarId: 'cigar', isHost: false });
    table.startGame('p1');

    // 1) Big raise >= 3x
    expect(table.handleAction('p1', { type: 'BET_OR_RAISE', amount: 60 }).ok).toBe(true);
    expect(table.chatMessages.filter((m) => m.isCrowd)).toHaveLength(1);

    // 2) Scared fold facing 3x raise
    expect(table.handleAction('p2', { type: 'FOLD' }).ok).toBe(true);
    expect(table.chatMessages.filter((m) => m.isCrowd)).toHaveLength(2);

    // p3 calls 60 -> FLOP
    expect(table.handleAction('p3', { type: 'CALL' }).ok).toBe(true);
    expect(table.street).toBe('FLOP');

    // 3) All players check on FLOP
    expect(table.handleAction('p3', { type: 'CHECK' }).ok).toBe(true);
    expect(table.handleAction('p1', { type: 'CHECK' }).ok).toBe(true);
    expect(table.street).toBe('TURN');
    expect(table.chatMessages.filter((m) => m.isCrowd)).toHaveLength(3);

    // 4) All-in on TURN
    expect(table.handleAction('p3', { type: 'BET_OR_RAISE', amount: 940 }).ok).toBe(true);
    expect(table.chatMessages.filter((m) => m.isCrowd)).toHaveLength(4);

    // 5) Big win at SHOWDOWN (all-in on TURN reveals hole cards immediately, then RIVER at 20ms, SHOWDOWN at 40ms)
    expect(table.handleAction('p1', { type: 'CALL' }).ok).toBe(true);
    expect(table.getStateForPlayer('p1').seats[2]?.holeCards).toHaveLength(2);
    expect(table.getStateForPlayer('p3').seats[0]?.holeCards).toHaveLength(2);
    vi.advanceTimersByTime(45);
    expect(table.street).toBe('SHOWDOWN');
    expect(table.chatMessages.filter((m) => m.isCrowd)).toHaveLength(5);

    table.destroy();

    // Verify 0% chance suppresses crowd comments completely
    const quiet = new PokerTable({
      roomId: 'QUIET1',
      settings: { smallBlind: 10, bigBlind: 20, startingStack: 1000, turnTimerSeconds: 0 },
      timers: { crowdChanceOverride: 0, crowdCooldownMs: 0 },
    });
    quiet.seatPlayer({ seatIndex: 0, playerId: 'p1', sessionToken: 't1', name: 'Alice', avatarId: 'baron', isHost: true });
    quiet.seatPlayer({ seatIndex: 1, playerId: 'p2', sessionToken: 't2', name: 'Bob', avatarId: 'whisky', isHost: false });
    quiet.startGame('p1');
    quiet.handleAction('p1', { type: 'BET_OR_RAISE', amount: 1000 });
    expect(quiet.chatMessages).toHaveLength(0);
    quiet.destroy();
  });

  it('lets a bot post first-person chat without double-posting a crowd message on the same action', () => {
    const table = new PokerTable({
      roomId: 'BOTCHAT1',
      settings: { smallBlind: 10, bigBlind: 20, startingStack: 1000, turnTimerSeconds: 0 },
      timers: {
        crowdChanceOverride: 100,
        crowdCooldownMs: 0,
        botChatChanceOverride: 100,
        botChatCooldownMs: 0,
      },
    });
    table.seatPlayer({ seatIndex: 0, playerId: 'human', sessionToken: 't1', name: 'Host', avatarId: 'baron', isHost: true });
    table.addBot();
    const bot = table.getOccupiedSeats().find((s) => s.isBot)!;
    table.startGame('human');

    // Human raises 3x (60) -> crowd comments (human is not a bot)
    expect(table.handleAction('human', { type: 'BET_OR_RAISE', amount: 60 }).ok).toBe(true);
    expect(table.chatMessages).toHaveLength(1);
    expect(table.chatMessages[0].isCrowd).toBe(true);

    // Bot folds to 3x raise -> bot comments first-person, NOT crowd (no double-post!)
    expect(table.handleAction(bot.playerId, { type: 'FOLD' }).ok).toBe(true);
    expect(table.chatMessages).toHaveLength(2);
    expect(table.chatMessages[1].senderId).toBe(bot.playerId);
    expect(table.chatMessages[1].senderName).toBe(bot.name);
    expect(table.chatMessages[1].isCrowd).toBeUndefined();
    table.destroy();
  });

  it('discovers custom message packs dynamically and supports mixing crowd and bot-chat packs', () => {
    const customPackName = '__test_custom_pack__';
    const customBotDir = path.join(MESSAGES_ROOT, 'bot-chat', customPackName);
    fs.mkdirSync(customBotDir, { recursive: true });
    fs.writeFileSync(
      path.join(customBotDir, 'scared-fold.json'),
      JSON.stringify(['CUSTOM_BOT_FOLD_LINE']),
      'utf-8'
    );

    try {
      expect(listBotChatPacks()).toContain(customPackName);
      expect(listCrowdPacks()).not.toContain(customPackName);

      const table = new PokerTable({
        roomId: 'MIXPACK',
        settings: {
          smallBlind: 10,
          bigBlind: 20,
          startingStack: 1000,
          turnTimerSeconds: 0,
          crowdPack: 'standard',
          botChatPack: customPackName,
        },
        timers: {
          crowdChanceOverride: 100,
          crowdCooldownMs: 0,
          botChatChanceOverride: 100,
          botChatCooldownMs: 0,
        },
      });
      table.seatPlayer({ seatIndex: 0, playerId: 'human', sessionToken: 't1', name: 'Host', avatarId: 'baron', isHost: true });
      table.addBot();
      const bot = table.getOccupiedSeats().find((s) => s.isBot)!;
      table.startGame('human');

      // Human raises 3x -> standard crowd pack responds
      expect(table.handleAction('human', { type: 'BET_OR_RAISE', amount: 60 }).ok).toBe(true);
      expect(table.chatMessages[0].isCrowd).toBe(true);
      expect(table.chatMessages[0].text).not.toBe('CUSTOM_BOT_FOLD_LINE');

      // Bot folds -> custom bot-chat pack responds
      expect(table.handleAction(bot.playerId, { type: 'FOLD' }).ok).toBe(true);
      expect(table.chatMessages[1].senderId).toBe(bot.playerId);
      expect(table.chatMessages[1].text).toBe('CUSTOM_BOT_FOLD_LINE');

      table.destroy();
    } finally {
      fs.rmSync(customBotDir, { recursive: true, force: true });
    }
  });

  it('puts all-in bot first in line without blocking opponent bot or crowd comments, and never auto-posts for humans', () => {
    const table = new PokerTable({
      roomId: 'ALLIN_CHAIN',
      settings: { smallBlind: 10, bigBlind: 20, startingStack: 1000, turnTimerSeconds: 0 },
      timers: {
        crowdChanceOverride: 100,
        crowdCooldownMs: 0,
        botChatChanceOverride: 100,
        botChatCooldownMs: 0,
      },
    });
    table.seatPlayer({ seatIndex: 0, playerId: 'human', sessionToken: 't1', name: 'Host', avatarId: 'baron', isHost: true });
    table.addBot();
    table.addBot();
    const [bot1, bot2] = table.getOccupiedSeats().filter((s) => s.isBot);
    table.startGame('human');

    // 3 players: seat 0 = dealer (UTG/acts first preflop), next clockwise bot1 = SB, bot2 = BB
    // Human calls 20, then bot1 shoves all-in!
    expect(table.handleAction('human', { type: 'CALL' }).ok).toBe(true);
    expect(table.chatMessages).toHaveLength(0);

    expect(table.handleAction(bot1.playerId, { type: 'BET_OR_RAISE', amount: 1000 }).ok).toBe(true);
    expect(table.chatMessages).toHaveLength(3);
    // 1st in line: the bot going all-in
    expect(table.chatMessages[0].senderId).toBe(bot1.playerId);
    expect(table.chatMessages[0].isCrowd).toBeUndefined();
    // 2nd: another seated bot reacting via opponent-all-in.json
    expect(table.chatMessages[1].senderId).toBe(bot2.playerId);
    expect(table.chatMessages[1].isCrowd).toBeUndefined();
    // 3rd: crowd still reacts (not blocked by bot1!)
    expect(table.chatMessages[2].isCrowd).toBe(true);
    table.destroy();

    // When a HUMAN goes all-in, human never auto-posts, while a seated bot and crowd can react
    const humanAllIn = new PokerTable({
      roomId: 'HUMAN_ALLIN',
      settings: { smallBlind: 10, bigBlind: 20, startingStack: 1000, turnTimerSeconds: 0 },
      timers: {
        crowdChanceOverride: 100,
        crowdCooldownMs: 0,
        botChatChanceOverride: 100,
        botChatCooldownMs: 0,
      },
    });
    humanAllIn.seatPlayer({ seatIndex: 0, playerId: 'human', sessionToken: 't1', name: 'Host', avatarId: 'baron', isHost: true });
    humanAllIn.addBot();
    const otherBot = humanAllIn.getOccupiedSeats().find((s) => s.isBot)!;
    humanAllIn.startGame('human');

    expect(humanAllIn.handleAction('human', { type: 'BET_OR_RAISE', amount: 1000 }).ok).toBe(true);
    expect(humanAllIn.chatMessages).toHaveLength(2);
    expect(humanAllIn.chatMessages.some((m) => m.senderId === 'human')).toBe(false);
    expect(humanAllIn.chatMessages[0].senderId).toBe(otherBot.playerId);
    expect(humanAllIn.chatMessages[1].isCrowd).toBe(true);
    humanAllIn.destroy();
  });

  it('lets a bot winning big comment first (bypassing bot cooldown), falling back to crowd if the bot stays quiet', () => {
    // 1) Winning bot comments -> crowd does NOT double-post
    const botWinsTable = new PokerTable({
      roomId: 'BIGWIN_BOT',
      settings: { smallBlind: 10, bigBlind: 20, startingStack: 1000, turnTimerSeconds: 0 },
      timers: {
        crowdChanceOverride: 100,
        crowdCooldownMs: 0,
        botChatChanceOverride: 100,
        botChatCooldownMs: 60_000, // huge cooldown — big-win should still let winning bot speak!
      },
    });
    botWinsTable.seatPlayer({ seatIndex: 0, playerId: 'human', sessionToken: 't1', name: 'Host', avatarId: 'baron', isHost: true });
    botWinsTable.addBot();
    const bot = botWinsTable.getOccupiedSeats().find((s) => s.isBot)!;
    botWinsTable.startGame('human');

    // Human raises to 200 (10x BB), bot shoves to 1000 -> bot comments on all-in (sets lastBotChatMs)
    expect(botWinsTable.handleAction('human', { type: 'BET_OR_RAISE', amount: 200 }).ok).toBe(true);
    expect(botWinsTable.handleAction(bot.playerId, { type: 'BET_OR_RAISE', amount: 1000 }).ok).toBe(true);
    const msgsBeforeFold = botWinsTable.chatMessages.length;

    // Human folds -> pot is 1200 (>= 12 * 20 = 240) -> bot wins big!
    expect(botWinsTable.handleAction('human', { type: 'FOLD' }).ok).toBe(true);
    const afterFoldMsgs = botWinsTable.chatMessages.slice(msgsBeforeFold);
    // Scared-fold crowd msg may precede, and last msg must be the winning bot's big-win (no crowd big-win double-post)
    const lastMsg = afterFoldMsgs[afterFoldMsgs.length - 1];
    expect(lastMsg.senderId).toBe(bot.playerId);
    expect(lastMsg.isCrowd).toBeUndefined();
    botWinsTable.destroy();

    // 2) Winning bot stays quiet (0%) -> crowd falls back and posts big-win
    const crowdFallback = new PokerTable({
      roomId: 'BIGWIN_FALLBACK',
      settings: { smallBlind: 10, bigBlind: 20, startingStack: 1000, turnTimerSeconds: 0 },
      timers: {
        crowdChanceOverride: 100,
        crowdCooldownMs: 0,
        botChatChanceOverride: 0,
        botChatCooldownMs: 0,
      },
    });
    crowdFallback.seatPlayer({ seatIndex: 0, playerId: 'human', sessionToken: 't1', name: 'Host', avatarId: 'baron', isHost: true });
    crowdFallback.addBot();
    const quietBot = crowdFallback.getOccupiedSeats().find((s) => s.isBot)!;
    crowdFallback.startGame('human');

    expect(crowdFallback.handleAction('human', { type: 'BET_OR_RAISE', amount: 200 }).ok).toBe(true);
    expect(crowdFallback.handleAction(quietBot.playerId, { type: 'BET_OR_RAISE', amount: 1000 }).ok).toBe(true);
    crowdFallback.chatMessages = [];
    expect(crowdFallback.handleAction('human', { type: 'FOLD' }).ok).toBe(true);
    // Crowd posts scared-fold + big-win (quietBot stays silent)
    expect(crowdFallback.chatMessages.every((m) => m.isCrowd === true)).toBe(true);
    expect(crowdFallback.chatMessages.length).toBeGreaterThanOrEqual(1);
    crowdFallback.destroy();
  });

  it('disables crowd or bot comments independently when pack is set to "none"', () => {
    // Crowd = none, Bot = standard -> only bot comments on all-in
    const noCrowd = new PokerTable({
      roomId: 'NOCROWD',
      settings: {
        smallBlind: 10,
        bigBlind: 20,
        startingStack: 1000,
        turnTimerSeconds: 0,
        crowdPack: 'none',
        botChatPack: 'standard',
      },
      timers: {
        crowdChanceOverride: 100,
        crowdCooldownMs: 0,
        botChatChanceOverride: 100,
        botChatCooldownMs: 0,
      },
    });
    noCrowd.seatPlayer({ seatIndex: 0, playerId: 'human', sessionToken: 't1', name: 'Host', avatarId: 'baron', isHost: true });
    noCrowd.addBot();
    noCrowd.startGame('human');
    expect(noCrowd.handleAction('human', { type: 'BET_OR_RAISE', amount: 1000 }).ok).toBe(true);
    expect(noCrowd.chatMessages.some((m) => m.isCrowd)).toBe(false);
    expect(noCrowd.chatMessages).toHaveLength(1);
    noCrowd.destroy();

    // Crowd = standard, Bot = none -> only crowd comments on all-in
    const noBot = new PokerTable({
      roomId: 'NOBOT',
      settings: {
        smallBlind: 10,
        bigBlind: 20,
        startingStack: 1000,
        turnTimerSeconds: 0,
        crowdPack: 'standard',
        botChatPack: 'none',
      },
      timers: {
        crowdChanceOverride: 100,
        crowdCooldownMs: 0,
        botChatChanceOverride: 100,
        botChatCooldownMs: 0,
      },
    });
    noBot.seatPlayer({ seatIndex: 0, playerId: 'human', sessionToken: 't1', name: 'Host', avatarId: 'baron', isHost: true });
    noBot.addBot();
    noBot.startGame('human');
    expect(noBot.handleAction('human', { type: 'BET_OR_RAISE', amount: 1000 }).ok).toBe(true);
    expect(noBot.chatMessages).toHaveLength(1);
    expect(noBot.chatMessages[0].isCrowd).toBe(true);
    noBot.destroy();

    // Both = none -> completely silent
    const bothOff = new PokerTable({
      roomId: 'BOTHOFF',
      settings: {
        smallBlind: 10,
        bigBlind: 20,
        startingStack: 1000,
        turnTimerSeconds: 0,
        crowdPack: 'none',
        botChatPack: 'none',
      },
      timers: {
        crowdChanceOverride: 100,
        crowdCooldownMs: 0,
        botChatChanceOverride: 100,
        botChatCooldownMs: 0,
      },
    });
    bothOff.seatPlayer({ seatIndex: 0, playerId: 'human', sessionToken: 't1', name: 'Host', avatarId: 'baron', isHost: true });
    bothOff.addBot();
    bothOff.startGame('human');
    expect(bothOff.handleAction('human', { type: 'BET_OR_RAISE', amount: 1000 }).ok).toBe(true);
    expect(bothOff.chatMessages).toHaveLength(0);
    bothOff.destroy();
  });
});
