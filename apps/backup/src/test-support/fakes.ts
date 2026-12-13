import { writeFile } from 'node:fs/promises';
import type { CommandOptions, CommandResult, RunCommand } from '../exec/run-command.ts';
import type { BackupConfig, R2Config } from '../config.ts';

export interface Call {
  cmd: string;
  args: string[];
  stdin: string | undefined;
}
type Handler = (call: Call) => Promise<CommandResult | undefined> | CommandResult | undefined;

const OK: CommandResult = { code: 0, stderr: '' };
const after = (args: string[], flag: string): string => args[args.indexOf(flag) + 1] ?? '';

/** A RunCommand that records calls and delegates to a handler (default: success). */
export function fakeRun(handler: Handler = () => OK): { run: RunCommand; calls: Call[] } {
  const calls: Call[] = [];
  const run = async (cmd: string, args: string[], options: CommandOptions = {}) => {
    const call: Call = { cmd, args, stdin: options.stdin };
    calls.push(call);
    return (await handler(call)) ?? OK;
  };
  return { run, calls };
}

/** Emulates pg_dump, tar -c and age by writing a small file where the real tool would. */
export function fakeToolchain(): Handler {
  return async ({ cmd, args }) => {
    if (cmd === 'pg_dump') await writeFile(after(args, '-f'), 'PGDUMP');
    if (cmd === 'tar' && args[0] === '-cf') await writeFile(args[1] ?? '', 'TAR-PLAINTEXT');
    if (cmd === 'age') await writeFile(after(args, '-o'), 'AGE-CIPHERTEXT');
  };
}

export const testR2: R2Config = {
  endpoint: 'https://acct.r2.example.test',
  bucket: 'bucket-test',
  accessKeyId: 'R2_TESTONLY_ID',
  secretAccessKey: 'R2_TESTONLY_SECRET',
};

export function testConfig(dir: string): BackupConfig {
  return {
    databaseUrl: 'postgres://u:p@db/vigia',
    ageRecipient: 'age1testonlyrecipient',
    r2: testR2,
    backupDir: `${dir}/backups`,
    jobopsDataDir: `${dir}/jobops`,
    serverId: '00000000-0000-0000-0000-000000000001',
  };
}
