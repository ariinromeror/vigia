import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { configDir, configPath, parseEnv } from './config.ts';
import { RepairCliError } from './errors.ts';

/** Same shape the panel makes (`vgr_` + 43 characters). Kept here because the program cannot import from the API. */
const KEY_RE = /^vgr_[A-Za-z0-9_-]{43}$/;

/** Add or replace some values in the config file, keeping the others. Folder 700, file 600. */
function updateConfig(home: string, changes: Record<string, string>): void {
  const dir = configDir(home);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  chmodSync(dir, 0o700);
  const path = configPath(home);
  const values = existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {};
  const text = Object.entries({ ...values, ...changes })
    .map(([name, value]) => `${name}=${value}\n`)
    .join('');
  const temp = `${path}.tmp`;
  writeFileSync(temp, text, { mode: 0o600 });
  chmodSync(temp, 0o600);
  renameSync(temp, path);
}

/** Read the clipboard with xclip, or xsel when xclip is not there. */
export function readSystemClipboard(): string {
  for (const [command, args] of [['xclip', ['-o', '-selection', 'clipboard']], ['xsel', ['-ob']]] as const) {
    const result = spawnSync(command, args, { encoding: 'utf8', timeout: 5000 });
    if (result.status === 0) return result.stdout;
  }
  throw new RepairCliError('REPAIR_CLI_CLIPBOARD', 'cannot read the clipboard: install xclip or xsel');
}

/** Save the key that is in the clipboard. Returns its first 8 characters, never the key. */
export function saveKey(home: string, readClipboard: () => string): string {
  const key = readClipboard().trim();
  if (!KEY_RE.test(key)) {
    throw new RepairCliError(
      'REPAIR_CLI_CLIPBOARD',
      'what is in the clipboard is not a repairer key: copy it again from Vigía → Ajustes → Llave del Reparador',
    );
  }
  updateConfig(home, { VIGIA_REPAIRER_KEY: key });
  return key.slice(0, 8);
}

/** Save the panel address. Only https. */
export function setUrl(home: string, raw: string): void {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new RepairCliError('REPAIR_CLI_BAD_INPUT', 'the address must look like https://…');
  }
  if (url.protocol !== 'https:') {
    throw new RepairCliError('REPAIR_CLI_BAD_INPUT', 'the address must start with https://');
  }
  updateConfig(home, { VIGIA_URL: url.origin });
}
