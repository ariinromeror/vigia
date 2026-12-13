import { codeOf, BackupError } from './errors.ts';
import { realCommands } from './commands/real-commands.ts';

export interface Commands {
  run(env: NodeJS.ProcessEnv): Promise<void>;
  restoreTest(env: NodeJS.ProcessEnv, identity: string): Promise<void>;
}
export interface Io {
  stderr(text: string): void;
  readStdin(): Promise<string>;
}

const USAGE = 'usage: backup run | backup restore-test';

/** Returns the process exit code: 0 ok, 1 a named failure (printed on stderr), 2 bad usage. */
export async function main(argv: string[], env: NodeJS.ProcessEnv, io: Io, commands: Commands): Promise<number> {
  const [command] = argv;
  if (command !== 'run' && command !== 'restore-test') {
    io.stderr(`${USAGE}\n`);
    return 2;
  }
  try {
    if (command === 'run') await commands.run(env);
    else await commands.restoreTest(env, (await io.readStdin()).trim());
    return 0;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    io.stderr(err instanceof BackupError ? `${codeOf(err, 'BACKUP_DUMP_FAILED')}: ${message}\n` : `unexpected error: ${message}\n`);
    return 1;
  }
}

if (import.meta.main) {
  const io: Io = {
    stderr: (text) => void process.stderr.write(text),
    readStdin: async () => {
      const chunks: Buffer[] = [];
      for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
      return Buffer.concat(chunks).toString('utf8');
    },
  };
  process.exitCode = await main(process.argv.slice(2), process.env, io, realCommands());
}
