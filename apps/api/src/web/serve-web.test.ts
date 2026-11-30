import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import fastify from 'fastify';
import { afterEach, expect, it } from 'vitest';
import { registerWeb } from './serve-web.ts';

const dirs: string[] = [];
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

async function tempWeb(withIndex: boolean): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'vigia-web-'));
  dirs.push(dir);
  if (withIndex) await writeFile(join(dir, 'index.html'), '<html>vigia-index</html>');
  return dir;
}

it('serves index.html for unknown front-end routes', async () => {
  const app = fastify();
  await registerWeb(app, await tempWeb(true));
  const res = await app.inject({ method: 'GET', url: '/some/route' });
  expect(res.statusCode).toBe(200);
  expect(res.body).toContain('vigia-index');
  const api = await app.inject({ method: 'GET', url: '/api/nope' });
  expect(api.statusCode).toBe(404);
  expect(api.json()).toStrictEqual({ error: 'not_found' });
  await app.close();
});

it('answers 404 when there is no build', async () => {
  const app = fastify();
  await registerWeb(app, await tempWeb(false));
  const res = await app.inject({ method: 'GET', url: '/' });
  expect(res.statusCode).toBe(404);
  await app.close();
});
