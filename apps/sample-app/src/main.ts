import { createServer } from './server.ts';

const port = Number(process.env['PORT'] ?? '8080');
const capMb = process.env['SAMPLE_MEMORY_CAP_MB'];
const chaos = process.env['SAMPLE_CHAOS'] === 'on';

createServer({
  chaos,
  ...(capMb ? { memoryCapBytes: Number(capMb) * 1024 * 1024 } : {}),
}).listen(port, '0.0.0.0', () => {
  process.stdout.write(`sample-app listening on ${String(port)} (chaos ${chaos ? 'on' : 'off'})\n`);
});
