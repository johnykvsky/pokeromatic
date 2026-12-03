import 'dotenv/config';
import type { IceServerConfig } from '@pokeromatic/shared';

export const PORT = Number(process.env.PORT || 3000);
export const HOST = process.env.HOST?.trim() || '0.0.0.0';
export const APP_PASSWORD = process.env.APP_PASSWORD?.trim() ?? '';
export const CORS_ORIGINS = (process.env.CORS_ORIGIN ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export function getIceServers(): IceServerConfig[] {
  const servers: IceServerConfig[] = [
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.l.google.com:19302' },
  ];

  const turnUrl = process.env.TURN_URL?.trim();
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: process.env.TURN_USER?.trim() || undefined,
      credential: process.env.TURN_PASS?.trim() || undefined,
    });
  }

  return servers;
}
