import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function readAppVersion(): string {
  try {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const rootPkgPath = path.resolve(__dirname, '../../package.json');
    const raw = fs.readFileSync(rootPkgPath, 'utf8');
    const parsed = JSON.parse(raw) as { version?: unknown };
    if (typeof parsed.version === 'string' && parsed.version.trim().length > 0) {
      return parsed.version.trim();
    }
  } catch {
    // Fallback if package.json cannot be read
  }
  return '0.0.0';
}

export const APP_VERSION = readAppVersion();
