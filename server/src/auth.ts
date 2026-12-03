import crypto from 'node:crypto';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import type { Socket } from 'socket.io';
import { INPUT_LIMITS } from '@pokeromatic/shared';
import { getSocketIp, type AuthAuditEvent } from './usageMonitor.js';

export const AUTH_COOKIE_NAME = 'pokeromatic_auth';
export const AUTH_ERROR_CODE = 'AUTH_REQUIRED';

const DEFAULT_COOKIE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const DEFAULT_MAX_FAILED_ATTEMPTS = 10;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export interface AuthGateOptions {
  password: string;
  cookieMaxAgeMs?: number;
  maxFailedAttempts?: number;
  windowMs?: number;
  now?: () => number;
  onEvent?: (event: AuthAuditEvent) => void;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

function sha256(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function safeEqualString(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256(a), sha256(b));
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

export function createAuthGate(options: AuthGateOptions) {
  const password = options.password.trim();
  const required = password.length > 0;
  const cookieMaxAgeMs = options.cookieMaxAgeMs ?? DEFAULT_COOKIE_MAX_AGE_MS;
  const maxFailedAttempts = options.maxFailedAttempts ?? DEFAULT_MAX_FAILED_ATTEMPTS;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const now = options.now ?? (() => Date.now());
  const onEvent = options.onEvent;

  // Derive signing key from APP_PASSWORD so cookies survive container restarts/sleep
  // and immediately invalidate if APP_PASSWORD is changed.
  const signingKey = required ? sha256(`pokeromatic-auth-v1:${password}`) : Buffer.alloc(0);

  const failedByIp = new Map<string, RateLimitEntry>();

  function signExpiry(expiresAt: number): string {
    return crypto.createHmac('sha256', signingKey).update(String(expiresAt)).digest('hex');
  }

  function createAuthToken(): string {
    const expiresAt = now() + cookieMaxAgeMs;
    const sig = signExpiry(expiresAt);
    return `${expiresAt}.${sig}`;
  }

  function verifyAuthToken(token: string | undefined): boolean {
    if (!required) return true;
    if (!token) return false;

    const dotIdx = token.indexOf('.');
    if (dotIdx <= 0) return false;

    const expStr = token.slice(0, dotIdx);
    const sigHex = token.slice(dotIdx + 1);
    if (!/^\d+$/.test(expStr) || !/^[0-9a-f]{64}$/i.test(sigHex)) {
      return false;
    }

    const expiresAt = Number(expStr);
    if (!Number.isSafeInteger(expiresAt) || expiresAt <= now()) {
      return false;
    }

    const expectedHex = signExpiry(expiresAt);
    const actualBuf = Buffer.from(sigHex, 'hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (actualBuf.length !== expectedBuf.length) return false;

    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  }

  function isCookieHeaderAuthenticated(cookieHeader: string | undefined): boolean {
    if (!required) return true;
    const cookies = parseCookieHeader(cookieHeader);
    return verifyAuthToken(cookies[AUTH_COOKIE_NAME]);
  }

  function getClientIp(req: Request): string {
    return req.ip || req.socket.remoteAddress || 'unknown';
  }

  function pruneExpiredRateLimits(currentTime: number): void {
    if (failedByIp.size <= 500) return;
    for (const [ip, entry] of failedByIp.entries()) {
      if (entry.resetAt <= currentTime) {
        failedByIp.delete(ip);
      }
    }
  }

  function checkRateLimit(ip: string): { allowed: boolean; retryAfterSeconds: number } {
    const currentTime = now();
    const entry = failedByIp.get(ip);
    if (!entry) return { allowed: true, retryAfterSeconds: 0 };

    if (entry.resetAt <= currentTime) {
      failedByIp.delete(ip);
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (entry.count >= maxFailedAttempts) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - currentTime) / 1000)),
      };
    }

    return { allowed: true, retryAfterSeconds: 0 };
  }

  function recordFailedAttempt(ip: string): void {
    const currentTime = now();
    pruneExpiredRateLimits(currentTime);
    const existing = failedByIp.get(ip);
    if (!existing || existing.resetAt <= currentTime) {
      failedByIp.set(ip, { count: 1, resetAt: currentTime + windowMs });
    } else {
      existing.count += 1;
    }
  }

  function clearFailedAttempts(ip: string): void {
    failedByIp.delete(ip);
  }

  function serializeCookie(value: string, maxAgeSeconds: number, secure: boolean): string {
    const parts = [
      `${AUTH_COOKIE_NAME}=${encodeURIComponent(value)}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
    ];
    if (secure) {
      parts.push('Secure');
    }
    return parts.join('; ');
  }

  const handleStatus: RequestHandler = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      required,
      authenticated: isCookieHeaderAuthenticated(req.headers.cookie),
    });
  };

  const handleLogin: RequestHandler = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    if (!required) {
      res.json({ ok: true, required: false });
      return;
    }

    const ip = getClientIp(req);
    const limit = checkRateLimit(ip);
    if (!limit.allowed) {
      onEvent?.({
        type: 'login_rate_limited',
        ip,
        retryAfterSeconds: limit.retryAfterSeconds,
      });
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({
        ok: false,
        error: 'Too many incorrect attempts. Please try again in a few minutes.',
      });
      return;
    }

    const submitted = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (
      !submitted ||
      submitted.length > INPUT_LIMITS.MAX_PASSWORD_LENGTH ||
      !safeEqualString(submitted, password)
    ) {
      recordFailedAttempt(ip);
      onEvent?.({ type: 'login_failed', ip });
      res.status(401).json({ ok: false, error: 'Incorrect club password.' });
      return;
    }

    clearFailedAttempts(ip);
    onEvent?.({ type: 'login_success', ip });
    const token = createAuthToken();
    const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
    res.setHeader('Set-Cookie', serializeCookie(token, cookieMaxAgeMs / 1000, isSecure));
    res.json({ ok: true, required: true });
  };

  const handleLogout: RequestHandler = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    onEvent?.({ type: 'logout', ip: getClientIp(req) });
    const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
    res.setHeader('Set-Cookie', serializeCookie('', 0, isSecure));
    res.json({ ok: true });
  };

  const requireApiAuth: RequestHandler = (req, res, next: NextFunction) => {
    if (!required || isCookieHeaderAuthenticated(req.headers.cookie)) {
      next();
      return;
    }
    res.status(401).json({ error: 'Authentication required' });
  };

  const socketAuthMiddleware = (socket: Socket, next: (err?: Error) => void) => {
    if (!required || isCookieHeaderAuthenticated(socket.handshake.headers.cookie)) {
      next();
      return;
    }
    onEvent?.({ type: 'socket_rejected', ip: getSocketIp(socket.handshake) });
    next(new Error(AUTH_ERROR_CODE));
  };

  return {
    required,
    createAuthToken,
    verifyAuthToken,
    isCookieHeaderAuthenticated,
    handleStatus,
    handleLogin,
    handleLogout,
    requireApiAuth,
    socketAuthMiddleware,
  };
}
