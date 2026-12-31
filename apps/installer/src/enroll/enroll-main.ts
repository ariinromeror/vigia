import { PATHS } from '../config/paths.ts';
import { InstallerError } from '../errors.ts';
import { confirmEnrolment, discardEnrolment, enrolmentStatus, startEnrolment, type KeyPaths } from './enroll.ts';

/**
 * The second entry of the installer image, run by installer-code.sh on the server by hand.
 * The socket cannot reach it: main.ts never loads it.
 */
const USAGE = 'ENROLL_USAGE: enroll-main.ts new|confirm|discard|status\n';
// Six digits and a line end: nothing longer is read.
const MAX_INPUT_BYTES = 16;

export interface EnrolIo {
  input: AsyncIterable<Buffer>;
  write: (data: Buffer | string) => void;
  now: () => number;
}

async function readCode(input: AsyncIterable<Buffer>): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of input) {
    chunks.push(chunk);
    size += chunk.length;
    if (size > MAX_INPUT_BYTES) break;
  }
  return Buffer.concat(chunks).toString('utf8').trim();
}

const COMMANDS: Record<string, (io: EnrolIo, paths: KeyPaths) => Promise<Buffer | string> | string> = {
  new: (_io, paths) => startEnrolment(paths),
  confirm: async (io, paths) => `${confirmEnrolment(await readCode(io.input), io.now(), paths)}\n`,
  discard: (_io, paths) => {
    discardEnrolment(paths);
    return 'DISCARDED\n';
  },
  status: (_io, paths) => `${enrolmentStatus(paths)}\n`,
};

/** Runs one order and returns the exit status. Only its result is written to the output. */
export async function main(args: string[], io: EnrolIo, paths: KeyPaths = PATHS): Promise<number> {
  const [name = ''] = args;
  const command = args.length === 1 && Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
  if (!command) {
    process.stderr.write(USAGE);
    return 2;
  }
  try {
    io.write(await command(io, paths));
    return 0;
  } catch (error) {
    // The name only: a message could repeat a path or a key.
    const reason = error instanceof InstallerError ? error.code : ((error as NodeJS.ErrnoException).code ?? 'UNEXPECTED');
    process.stderr.write(`ENROLL_FAILED: ${reason}\n`);
    return 1;
  }
}

if (import.meta.main) {
  const io = { input: process.stdin, write: (data: Buffer | string) => void process.stdout.write(data), now: Date.now };
  process.exitCode = await main(process.argv.slice(2), io);
}
