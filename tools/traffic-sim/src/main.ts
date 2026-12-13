import { runCli } from './cli.ts';

const code = await runCli(process.argv.slice(2), {
  fetchFn: (url) => fetch(url),
  now: () => Date.now(),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  out: (s) => process.stdout.write(s),
  err: (s) => process.stderr.write(s),
});
process.exit(code);
