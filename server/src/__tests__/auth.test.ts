import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import type { Socket } from 'socket.io';
import {
  AUTH_COOKIE_NAME,
  AUTH_ERROR_CODE,
  createAuthGate,
  parseCookieHeader,
} from '../auth.js';

function createMockReq(overrides: Partial<Request> = {}): Request {
  return {
    headers: {},
    body: {},
    ip: '127.0.0.1',
    secure: false,
    socket: { remoteAddress: '127.0.0.1' },
    ...overrides,
  } as unknown as Request;
}

function createMockRes() {
  const headers = new Map<string, string>();
  let statusCode = 200;
  let body: unknown;

  const res = {
    setHeader(key: string, value: string) {
      headers.set(key.toLowerCase(), value);
      return res;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
      return res;
    },
  } as unknown as Response;

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => body,
    getHeader: (key: string) => headers.get(key.toLowerCase()),
  };
}

describe('auth gate', () => {
  it('parses cookie headers safely', () => {
    expect(parseCookieHeader(undefined)).toEqual({});
    expect(parseCookieHeader(`foo=bar; ${AUTH_COOKIE_NAME}=123.abc`)).toEqual({
      foo: 'bar',
      [AUTH_COOKIE_NAME]: '123.abc',
    });
  });

  it('allows everything when APP_PASSWORD is empty', () => {
    const gate = createAuthGate({ password: '' });
    expect(gate.required).toBe(false);
    expect(gate.isCookieHeaderAuthenticated(undefined)).toBe(true);

    const statusRes = createMockRes();
    gate.handleStatus(createMockReq(), statusRes.res, vi.fn());
    expect(statusRes.getBody()).toEqual({ required: false, authenticated: true });

    const nextApi = vi.fn();
    gate.requireApiAuth(createMockReq(), createMockRes().res, nextApi);
    expect(nextApi).toHaveBeenCalledOnce();

    const nextSocket = vi.fn();
    gate.socketAuthMiddleware({ handshake: { headers: {} } } as unknown as Socket, nextSocket);
    expect(nextSocket).toHaveBeenCalledWith();
  });

  it('validates signed tokens, rejects tampering, expiry, and password rotation', () => {
    let currentTime = 1_700_000_000_000;
    const gate = createAuthGate({
      password: 'secret-club-password',
      cookieMaxAgeMs: 60_000,
      now: () => currentTime,
    });

    const token = gate.createAuthToken();
    expect(gate.verifyAuthToken(token)).toBe(true);
    expect(gate.verifyAuthToken(`${token.slice(0, -1)}0`)).toBe(false);
    expect(gate.verifyAuthToken('not-a-valid-token')).toBe(false);

    // Same password across restart keeps cookie valid
    const restartedGate = createAuthGate({
      password: 'secret-club-password',
      cookieMaxAgeMs: 60_000,
      now: () => currentTime,
    });
    expect(restartedGate.verifyAuthToken(token)).toBe(true);

    // Rotated password invalidates existing cookie immediately
    const rotatedGate = createAuthGate({
      password: 'new-club-password',
      cookieMaxAgeMs: 60_000,
      now: () => currentTime,
    });
    expect(rotatedGate.verifyAuthToken(token)).toBe(false);

    // Expired token is rejected
    currentTime += 60_001;
    expect(gate.verifyAuthToken(token)).toBe(false);
  });

  it('blocks unauthenticated API and Socket.IO requests and grants access after login', () => {
    const gate = createAuthGate({ password: 'ace-high' });

    // Unauthenticated API blocked
    const blockedRes = createMockRes();
    const blockedNext = vi.fn();
    gate.requireApiAuth(createMockReq(), blockedRes.res, blockedNext);
    expect(blockedNext).not.toHaveBeenCalled();
    expect(blockedRes.getStatus()).toBe(401);

    // Unauthenticated socket blocked
    const socketErrNext = vi.fn();
    gate.socketAuthMiddleware({ handshake: { headers: {} } } as unknown as Socket, socketErrNext);
    expect(socketErrNext).toHaveBeenCalledOnce();
    expect((socketErrNext.mock.calls[0][0] as Error).message).toBe(AUTH_ERROR_CODE);

    // Wrong password rejected
    const badLoginRes = createMockRes();
    gate.handleLogin(createMockReq({ body: { password: 'wrong' } }), badLoginRes.res, vi.fn());
    expect(badLoginRes.getStatus()).toBe(401);
    expect(badLoginRes.getHeader('set-cookie')).toBeUndefined();

    // Correct password sets HttpOnly Secure cookie when behind HTTPS proxy
    const goodLoginRes = createMockRes();
    gate.handleLogin(
      createMockReq({
        body: { password: 'ace-high' },
        secure: true,
      }),
      goodLoginRes.res,
      vi.fn()
    );
    expect(goodLoginRes.getStatus()).toBe(200);
    const setCookie = goodLoginRes.getHeader('set-cookie') ?? '';
    expect(setCookie).toContain(`${AUTH_COOKIE_NAME}=`);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Secure');

    const cookiePair = setCookie.split(';')[0];

    // Authenticated API passes
    const allowedNext = vi.fn();
    gate.requireApiAuth(
      createMockReq({ headers: { cookie: cookiePair } }),
      createMockRes().res,
      allowedNext
    );
    expect(allowedNext).toHaveBeenCalledOnce();

    // Authenticated Socket.IO passes
    const socketOkNext = vi.fn();
    gate.socketAuthMiddleware(
      { handshake: { headers: { cookie: cookiePair } } } as unknown as Socket,
      socketOkNext
    );
    expect(socketOkNext).toHaveBeenCalledWith();
  });

  it('rate-limits repeated failed login attempts per IP and clears after window', () => {
    let currentTime = 1_700_000_000_000;
    const gate = createAuthGate({
      password: 'royal-flush',
      maxFailedAttempts: 3,
      windowMs: 10_000,
      now: () => currentTime,
    });

    for (let i = 0; i < 3; i++) {
      const res = createMockRes();
      gate.handleLogin(
        createMockReq({ ip: '10.0.0.5', body: { password: 'nope' } }),
        res.res,
        vi.fn()
      );
      expect(res.getStatus()).toBe(401);
    }

    // 4th attempt is rate-limited even if password is correct
    const limitedRes = createMockRes();
    gate.handleLogin(
      createMockReq({ ip: '10.0.0.5', body: { password: 'royal-flush' } }),
      limitedRes.res,
      vi.fn()
    );
    expect(limitedRes.getStatus()).toBe(429);
    expect(limitedRes.getHeader('retry-after')).toBe('10');

    // Different IP is unaffected
    const otherIpRes = createMockRes();
    gate.handleLogin(
      createMockReq({ ip: '10.0.0.6', body: { password: 'royal-flush' } }),
      otherIpRes.res,
      vi.fn()
    );
    expect(otherIpRes.getStatus()).toBe(200);

    // After window expires, original IP can log in again
    currentTime += 10_001;
    const recoveredRes = createMockRes();
    gate.handleLogin(
      createMockReq({ ip: '10.0.0.5', body: { password: 'royal-flush' } }),
      recoveredRes.res,
      vi.fn()
    );
    expect(recoveredRes.getStatus()).toBe(200);
  });
});
