import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import type { Socket } from 'socket.io';
import { createAuthGate } from '../auth.js';
import { getSocketIp, UsageMonitor } from '../usageMonitor.js';

function createMockReq(overrides: Partial<Request> = {}): Request {
  return {
    headers: {},
    body: {},
    ip: '203.0.113.10',
    secure: true,
    socket: { remoteAddress: '203.0.113.10' },
    ...overrides,
  } as unknown as Request;
}

function createMockRes() {
  const res = {
    setHeader: vi.fn().mockReturnThis(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;
  return res;
}

describe('UsageMonitor', () => {
  it('extracts client IP from proxy headers and falls back to handshake address', () => {
    expect(
      getSocketIp({
        headers: { 'x-forwarded-for': '198.51.100.7, 10.0.0.1' },
        address: '127.0.0.1',
      })
    ).toBe('198.51.100.7');

    expect(
      getSocketIp({
        headers: { 'x-forwarded-for': ['198.51.100.9', '10.0.0.1'] },
        address: '127.0.0.1',
      })
    ).toBe('198.51.100.9');

    expect(getSocketIp({ headers: {}, address: '127.0.0.1' })).toBe('127.0.0.1');
    expect(getSocketIp({})).toBe('unknown');
  });

  it('logs structured JSON events and tracks live/total usage metrics', () => {
    let currentTime = 1_700_000_000_000;
    const lines: string[] = [];
    const monitor = new UsageMonitor({
      now: () => currentTime,
      log: (line) => lines.push(line),
    });

    monitor.recordSocketConnect('s1', '203.0.113.1');
    monitor.recordSocketConnect('s2', '203.0.113.2');
    monitor.recordRoomCreated({
      roomId: 'ABC123',
      hostName: 'Alice',
      botCount: 2,
      activeRooms: 1,
      connectedPlayers: 1,
    });
    monitor.recordPlayerJoin({
      roomId: 'ABC123',
      playerName: 'Bob',
      reconnect: false,
      roomPlayersConnected: 2,
      totalConnectedPlayers: 2,
    });
    monitor.recordHandStart({
      roomId: 'ABC123',
      handNumber: 1,
      eligiblePlayers: 4,
      smallBlind: 10,
      bigBlind: 20,
    });
    monitor.recordPlayerLeave({
      roomId: 'ABC123',
      playerName: 'Bob',
      roomPlayersConnected: 1,
    });
    monitor.recordSocketDisconnect('s2', 'client namespace disconnect', 'ABC123');
    monitor.recordRoomCleanedUp('OLD999', 1);

    currentTime += 42_000;
    const snapshot = monitor.getSnapshot([
      {
        roomId: 'ABC123',
        street: 'PREFLOP',
        handNumber: 1,
        isPaused: false,
        playersConnected: 1,
        playersTotal: 1,
        bots: 2,
      },
    ]);

    expect(snapshot.uptimeSeconds).toBe(42);
    expect(snapshot.live).toEqual({
      activeSockets: 1,
      activeRooms: 1,
      connectedPlayers: 1,
      seatedBots: 2,
      rooms: [
        {
          roomId: 'ABC123',
          street: 'PREFLOP',
          handNumber: 1,
          isPaused: false,
          playersConnected: 1,
          playersTotal: 1,
          bots: 2,
        },
      ],
    });
    expect(snapshot.totals.sockets).toEqual({
      totalConnections: 2,
      peakConcurrent: 2,
    });
    expect(snapshot.totals.rooms).toEqual({
      totalCreated: 1,
      totalCleanedUp: 1,
      peakActive: 1,
    });
    expect(snapshot.totals.players).toEqual({
      totalJoins: 1,
      totalReconnects: 0,
      totalLeaves: 1,
      peakConnected: 2,
    });
    expect(snapshot.totals.games).toEqual({
      totalHandsDealt: 1,
    });
    expect(snapshot.memoryMb.rss).toBeGreaterThan(0);

    const parsed = lines.map((l) => JSON.parse(l) as Record<string, unknown>);
    expect(parsed.map((e) => e.event)).toEqual([
      'socket:connect',
      'socket:connect',
      'room:create',
      'room:join',
      'game:hand_start',
      'room:leave',
      'socket:disconnect',
      'room:cleanup',
    ]);
    expect(parsed[4]).toMatchObject({
      event: 'game:hand_start',
      roomId: 'ABC123',
      handNumber: 1,
      blinds: '10/20',
    });
  });

  it('records auth audit events without logging passwords', () => {
    const lines: string[] = [];
    const monitor = new UsageMonitor({ log: (line) => lines.push(line) });
    const gate = createAuthGate({
      password: 'top-secret-club-pass',
      maxFailedAttempts: 1,
      onEvent: (ev) => monitor.recordAuthEvent(ev),
    });

    gate.handleLogin(
      createMockReq({ ip: '198.51.100.5', body: { password: 'wrong-attempt' } }),
      createMockRes(),
      vi.fn()
    );
    gate.handleLogin(
      createMockReq({ ip: '198.51.100.5', body: { password: 'top-secret-club-pass' } }),
      createMockRes(),
      vi.fn()
    );
    gate.handleLogin(
      createMockReq({ ip: '198.51.100.6', body: { password: 'top-secret-club-pass' } }),
      createMockRes(),
      vi.fn()
    );
    gate.handleLogout(createMockReq({ ip: '198.51.100.6' }), createMockRes(), vi.fn());
    gate.socketAuthMiddleware(
      { handshake: { headers: { 'x-forwarded-for': '198.51.100.7' } } } as unknown as Socket,
      vi.fn()
    );

    const snapshot = monitor.getSnapshot([]);
    expect(snapshot.totals.auth).toEqual({
      loginSuccess: 1,
      loginFailed: 1,
      loginRateLimited: 1,
      logout: 1,
      socketRejected: 1,
    });

    const rawLogs = lines.join('\n');
    expect(rawLogs).not.toContain('top-secret-club-pass');
    expect(rawLogs).not.toContain('wrong-attempt');
  });
});
