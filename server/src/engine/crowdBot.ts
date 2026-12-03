import { randomInt } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type CrowdEvent =
  | 'all-in'
  | 'big-raise'
  | 'scared-fold'
  | 'all-check'
  | 'big-win';

export type BotChatEvent = CrowdEvent | 'opponent-all-in';

export const DISABLED_MESSAGE_PACK = 'none';
export const DEFAULT_MESSAGE_PACK = 'standard';

const PACK_NAME_RE = /^[a-zA-Z0-9_-]+$/;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveReactionDir(folderName: string): string {
  const candidates = [
    path.resolve(__dirname, `../../../messages/${folderName}`),
    path.resolve(process.cwd(), `messages/${folderName}`),
    path.resolve(process.cwd(), `../messages/${folderName}`),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return candidates[0];
}

const CROWD_DIR = resolveReactionDir('crowd');
const BOT_CHAT_DIR = resolveReactionDir('bot-chat');

export function sanitizePackName(pack?: string): string {
  if (typeof pack === 'string') {
    const trimmed = pack.trim();
    if (PACK_NAME_RE.test(trimmed)) {
      return trimmed;
    }
  }
  return DEFAULT_MESSAGE_PACK;
}

function listPacksInDir(baseDir: string): string[] {
  try {
    const entries = fs.readdirSync(baseDir, { withFileTypes: true });
    const packs = entries
      .filter(
        (entry) =>
          entry.isDirectory() &&
          PACK_NAME_RE.test(entry.name) &&
          entry.name.toLowerCase() !== DISABLED_MESSAGE_PACK
      )
      .map((entry) => entry.name);

    packs.sort((a, b) => {
      if (a === DEFAULT_MESSAGE_PACK) return -1;
      if (b === DEFAULT_MESSAGE_PACK) return 1;
      return a.localeCompare(b, undefined, { sensitivity: 'base' });
    });

    const folderPacks = packs.length > 0 ? packs : [DEFAULT_MESSAGE_PACK];
    return [DISABLED_MESSAGE_PACK, ...folderPacks];
  } catch {
    return [DISABLED_MESSAGE_PACK, DEFAULT_MESSAGE_PACK];
  }
}

export function listCrowdPacks(): string[] {
  return listPacksInDir(CROWD_DIR);
}

export function listBotChatPacks(): string[] {
  return listPacksInDir(BOT_CHAT_DIR);
}

export function resolveValidCrowdPack(pack?: string): string {
  const safe = sanitizePackName(pack);
  if (safe === DISABLED_MESSAGE_PACK) return DISABLED_MESSAGE_PACK;
  const available = listCrowdPacks();
  return available.includes(safe) ? safe : DEFAULT_MESSAGE_PACK;
}

export function resolveValidBotChatPack(pack?: string): string {
  const safe = sanitizePackName(pack);
  if (safe === DISABLED_MESSAGE_PACK) return DISABLED_MESSAGE_PACK;
  const available = listBotChatPacks();
  return available.includes(safe) ? safe : DEFAULT_MESSAGE_PACK;
}

function resolvePackDir(baseDir: string, pack?: string): string {
  const safe = sanitizePackName(pack);
  const packDir = path.join(baseDir, safe);
  try {
    if (fs.statSync(packDir).isDirectory()) {
      return packDir;
    }
  } catch {
    // fall back to standard pack
  }
  return path.join(baseDir, DEFAULT_MESSAGE_PACK);
}

function loadLinesFromDir(baseDir: string, event: BotChatEvent, pack?: string): string[] {
  if (sanitizePackName(pack) === DISABLED_MESSAGE_PACK) {
    return [];
  }
  const packDir = resolvePackDir(baseDir, pack);
  const filePath = path.join(packDir, `${event}.json`);
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is string => typeof item === 'string' && item.trim().length > 0
      );
    }
  } catch {
    // ignore missing or malformed JSON
  }
  return [];
}

function pickFromDir(
  baseDir: string,
  event: BotChatEvent,
  vars?: { player?: string; amount?: number },
  pack?: string
): string | null {
  const lines = loadLinesFromDir(baseDir, event, pack);
  if (lines.length === 0) return null;
  let line = lines[randomInt(0, lines.length)];
  if (vars?.player) {
    line = line.replaceAll('{player}', vars.player);
  }
  if (typeof vars?.amount === 'number') {
    line = line.replaceAll('{amount}', vars.amount.toLocaleString());
  }
  return line;
}

export function loadCrowdLines(event: CrowdEvent, pack = DEFAULT_MESSAGE_PACK): string[] {
  return loadLinesFromDir(CROWD_DIR, event, pack);
}

export function loadBotChatLines(event: BotChatEvent, pack = DEFAULT_MESSAGE_PACK): string[] {
  return loadLinesFromDir(BOT_CHAT_DIR, event, pack);
}

export function pickCrowdComment(
  event: CrowdEvent,
  vars?: { player?: string; amount?: number },
  pack = DEFAULT_MESSAGE_PACK
): string | null {
  return pickFromDir(CROWD_DIR, event, vars, pack);
}

export function pickBotChatComment(
  event: BotChatEvent,
  vars?: { player?: string; amount?: number },
  pack = DEFAULT_MESSAGE_PACK
): string | null {
  return pickFromDir(BOT_CHAT_DIR, event, vars, pack);
}
