import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@pokeromatic/shared';
import { APP_PASSWORD, CORS_ORIGINS, HOST, PORT } from './config.js';
import { createAuthGate } from './auth.js';
import { RoomManager } from './rooms/RoomManager.js';
import { registerSocketHandlers } from './rooms/socketHandlers.js';
import { loadSavedBlindLevels, saveBlindLevels } from './rooms/blindLevelsStore.js';
import { listBotChatPacks, listCrowdPacks } from './engine/crowdBot.js';
import { UsageMonitor } from './usageMonitor.js';
import { APP_VERSION } from './version.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '32kb' }));
const httpServer = http.createServer(app);
const usageMonitor = new UsageMonitor();
const authGate = createAuthGate({
  password: APP_PASSWORD,
  onEvent: (event) => usageMonitor.recordAuthEvent(event),
});

const socketCors =
  CORS_ORIGINS.length > 0
    ? { origin: CORS_ORIGINS, credentials: true }
    : process.env.NODE_ENV !== 'production'
      ? { origin: true, credentials: true }
      : undefined;

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  ...(socketCors ? { cors: socketCors } : {}),
  pingInterval: 20_000,
  pingTimeout: 15_000,
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, version: APP_VERSION });
});

app.get('/api/auth/status', authGate.handleStatus);
app.post('/api/auth/login', authGate.handleLogin);
app.post('/api/auth/logout', authGate.handleLogout);

app.get('/api/blind-levels', authGate.requireApiAuth, (_req, res) => {
  res.json({ blindLevels: loadSavedBlindLevels() });
});

app.put('/api/blind-levels', authGate.requireApiAuth, (req, res) => {
  const saved = saveBlindLevels(req.body?.blindLevels);
  res.json({ ok: true, blindLevels: saved });
});

app.get('/api/message-packs', authGate.requireApiAuth, (_req, res) => {
  res.json({
    crowd: listCrowdPacks(),
    botChat: listBotChatPacks(),
  });
});

app.get('/api/stats', authGate.requireApiAuth, (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    version: APP_VERSION,
    ...usageMonitor.getSnapshot(roomManager.getRoomSummaries()),
  });
});

io.use(authGate.socketAuthMiddleware);
const roomManager = new RoomManager(io, usageMonitor);
registerSocketHandlers(io, roomManager, usageMonitor);

// Single-port static serving of built React client (for production)
const clientDistPath = path.resolve(__dirname, '../../client/dist');
const clientIndexHtml = path.join(clientDistPath, 'index.html');

if (fs.existsSync(clientIndexHtml)) {
  app.use(
    express.static(clientDistPath, {
      setHeaders: (res, filePath) => {
        if (path.basename(filePath) === 'index.html') {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );
  // Express 5-safe SPA fallback (registered after /api and static)
  app.use((_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(clientIndexHtml);
  });
}

httpServer.listen(PORT, HOST, () => {
  const gateStatus = authGate.required ? 'enabled (APP_PASSWORD set)' : 'disabled';
  console.log(
    `Pokeromatic v${APP_VERSION} server listening on http://${HOST}:${PORT} (password gate: ${gateStatus})`
  );
});

let shuttingDown = false;
const shutdown = () => {
  if (shuttingDown) return;
  shuttingDown = true;
  io.close(() => {
    process.exit(0);
  });
  httpServer.closeIdleConnections?.();
  setTimeout(() => process.exit(0), 1500).unref();
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
