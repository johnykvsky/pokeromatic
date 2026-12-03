# Pokeromatic

A browser-based **No-Limit Texas Hold'em** poker table for up to **10 friends**, styled after a private Gentlemen's Club card room with built-in **WebRTC voice chat** and bot players.

No user accounts or database required — deploy with an optional shared club password, share the link, and play.

---

## Features

- **Full Texas Hold'em engine:** up to 10 seats, CSPRNG (`crypto.randomInt`) shuffling, side pots, pre-actions, live all-in equity percentages, grayed-out folded cards, and voluntary card reveal at showdown.
- **Session & tournament controls:** configurable 10-level blind schedules (defaulting from `10/20` up to `2500/5000`, persisted locally to `blind-levels.json`), turn timer, session win counters, optional match win target, and busted-player rebuys (`max(startingStack, bigBlind * 10)` or optional host-enabled **Custom rebuy** stack input, `-2` wins).
- **Voice & table chat:** peer-to-peer WebRTC voice chat (public STUN enabled by default, optional TURN) plus live text chat.
- **Bots & reaction packs:** add AI bots to fill seats, with customizable crowd and bot-chat reaction packs under `messages/` (includes `standard` and `walaszek`).
- **Table customization:** club avatars and selectable card-back themes.

---

## Quick Start (Local)

**Prerequisites:** Node.js `>= 20`

```bash
npm install
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

For hot-reload development (`localhost:5173` proxying to `:3000`):

```bash
npm run dev
```

Run typechecks and unit tests:

```bash
npm run typecheck
npm test
```

> **Makefile shortcuts:** You can also manage the server in the background with `make start`, `make status`, `make logs`, `make restart`, and `make stop` (run `make help` for all targets).

---

## Deploying on Render

Browsers require **HTTPS** for microphone access (voice chat) outside `localhost`. The repo includes a production [Dockerfile](./Dockerfile) (health check at `/api/health`) and a [render.yaml](./render.yaml) Blueprint:

1. In [Render](https://render.com), create a new **Blueprint** and connect this repository (Render automatically detects `render.yaml` and builds the Docker image).
2. Set `APP_PASSWORD` in the Render environment variables to protect the table with a shared club password (recommended for public URLs).
3. *(Optional)* Add `TURN_URL`, `TURN_USER`, and `TURN_PASS` if any players are behind strict corporate/mobile firewalls.

Render serves the app over HTTPS with WebSockets out of the box — create a table and share the invite link.

To run the same container locally or on any Docker host:

```bash
docker build -t pokeromatic .
docker run -p 3000:3000 --env-file .env pokeromatic
```

---

## Alternative: Local Hosting with Cloudflare Quick Tunnel

If you want to host temporarily from your own machine without deploying, install [`cloudflared`](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/), start the server (`npm run build && npm start` or `make start`), and expose it over HTTPS:

```bash
npm run tunnel
# or backgrounded: make tunnel / make stop-tunnel
```

Share the generated `https://....trycloudflare.com` URL with your friends.

---

## Configuration (`.env`)

Copy `.env.example` to `.env` to customize settings (all variables are optional for local use):

```env
PORT=3000

# Shared club password gate (leave empty to disable)
APP_PASSWORD=

# Optional TURN server for WebRTC voice behind strict NAT/firewalls
# (Public STUN servers stun.cloudflare.com & stun.l.google.com are enabled by default;
#  e.g. Metered Free TURN or self-hosted Coturn)
TURN_URL=turn:your-turn-host:3478
TURN_USER=username
TURN_PASS=password

# Optional comma-separated Socket.IO CORS origins in production
# (Leave empty when serving client & server from the same origin, e.g. Render)
CORS_ORIGIN=
```

---

## Project Structure

- `client/` — React + Vite + Tailwind frontend
- `server/` — Express, Socket.IO, poker engine, auth gate, and bot logic
- `shared/` — Shared TypeScript types, events, default blind levels, input validation helpers, and avatar definitions
- `messages/` — JSON message packs for `crowd/` and `bot-chat/` reactions

## License

[MIT](./LICENSE)
