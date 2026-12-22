import { homedir } from 'node:os';
import { runCli } from './commands.ts';
import { readSystemClipboard } from './save-key.ts';

/** Text through the standard input. With no pipe (a terminal) there is nothing to read. */
async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return '';
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk as Buffer));
  return Buffer.concat(chunks).toString('utf8');
}

const code = await runCli(process.argv.slice(2), {
  home: homedir(),
  readStdin,
  readClipboard: readSystemClipboard,
  out: (text) => process.stdout.write(text),
  err: (text) => process.stderr.write(text),
});
process.exit(code);
