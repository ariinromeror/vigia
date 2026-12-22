import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { RepairCliError } from './errors.ts';

export interface RepairerConfig {
  url: string;
  key: string;
}

export function configDir(home: string): string {
  return join(home, '.config', 'vigia');
}

export function configPath(home: string): string {
  return join(configDir(home), 'repairer.env');
}

const FIX = 'chmod 700 ~/.config/vigia && chmod 600 ~/.config/vigia/repairer.env';

/** Folder 700 and file 600, both ours. The file holds the key, so nobody else may read it. */
function assertSafe(home: string): void {
  const uid = process.getuid?.();
  for (const [path, mode] of [[configDir(home), 0o700], [configPath(home), 0o600]] as const) {
    const info = statSync(path);
    const loose = (info.mode & 0o077) !== 0 || (uid !== undefined && info.uid !== uid);
    if (loose) {
      throw new RepairCliError(
        'REPAIR_CLI_CONFIG_UNSAFE',
        `other people can reach ${path} (it must be ${mode.toString(8)} and yours). Fix it with: ${FIX}`,
      );
    }
  }
}

export function parseEnv(text: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const match = /^\s*([A-Z_]+)=(.*)$/.exec(line);
    if (match?.[1] !== undefined && match[2] !== undefined) values[match[1]] = match[2].trim();
  }
  return values;
}

export function loadConfig(home: string): RepairerConfig {
  let text: string;
  try {
    assertSafe(home);
    text = readFileSync(configPath(home), 'utf8');
  } catch (err) {
    if (err instanceof RepairCliError) throw err;
    throw new RepairCliError(
      'REPAIR_CLI_CONFIG_MISSING',
      'no config file yet: run "set-url <https://…>" and "save-key --from-clipboard" first',
    );
  }
  const values = parseEnv(text);
  const url = values['VIGIA_URL']?.replace(/\/+$/, '');
  const key = values['VIGIA_REPAIRER_KEY'];
  if (!url || !key) {
    throw new RepairCliError(
      'REPAIR_CLI_CONFIG_MISSING',
      'the config file needs both the address and the key: run "set-url <https://…>" and "save-key --from-clipboard"',
    );
  }
  return { url, key };
}
