/**
 * Process env loader. Validates required vars on boot and exposes a typed config object.
 * Keep this module dependency-free so it can be imported very early.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

function readEnvFile(path: string): Record<string, string> {
  if (!existsSync(path)) return {};
  const out: Record<string, string> = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

const ENV_PATH = resolve(process.cwd(), '.env');
const fileEnv = readEnvFile(ENV_PATH);

function get(key: string): string | undefined {
  return process.env[key] ?? fileEnv[key];
}

/**
 * Returns a 32-byte key (hex). If CONNECTION_SECRET_KEY is unset, generates one and writes it
 * to .env so subsequent boots reuse it. This is a dev-friendly fallback; for production set
 * the env var explicitly.
 */
function ensureConnectionKey(): string {
  const existing = get('CONNECTION_SECRET_KEY');
  if (existing && /^[0-9a-fA-F]{64}$/.test(existing)) return existing;

  const generated = randomBytes(32).toString('hex');
  try {
    mkdirSync(dirname(ENV_PATH), { recursive: true });
    const current = existsSync(ENV_PATH) ? readFileSync(ENV_PATH, 'utf8') : '';
    const line = `CONNECTION_SECRET_KEY=${generated}\n`;
    const next = current.includes('CONNECTION_SECRET_KEY=')
      ? current.replace(/CONNECTION_SECRET_KEY=.*$/m, line.trim())
      : current + (current.endsWith('\n') || current === '' ? '' : '\n') + line;
    writeFileSync(ENV_PATH, next);
  } catch {
    // ignore — caller still gets a valid key for this process
  }
  process.env.CONNECTION_SECRET_KEY = generated;
  return generated;
}

export const env = {
  port: Number(get('PORT') ?? 3000),
  connectionSecretKey: ensureConnectionKey(),
  sqlitePath: get('SQLITE_PATH') ?? resolve(process.cwd(), 'data/mft.sqlite'),
} as const;
