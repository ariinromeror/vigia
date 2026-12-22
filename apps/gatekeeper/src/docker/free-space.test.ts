import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { GatekeeperError } from '../errors.ts';
import { type FakeDocker, type FakeRoutes, startFakeDocker } from '../test/docker-fake.ts';
import { startRelay } from '../test/relay-fake.ts';
import { tmpTree } from '../test/tmp-tree.ts';
import { freeSpace, planFreeSpaceNow } from './free-space.ts';

let fake: FakeDocker | undefined;
afterEach(async () => {
  await fake?.close();
  fake = undefined;
});

const PREFIX = 'ghcr.io/ariinromeror/vigia-';
const IMAGES = [
  { Id: 'sha256:cur', RepoTags: [`${PREFIX}api:v2`], RepoDigests: [], Size: 500 },
  { Id: 'sha256:prev', RepoTags: [`${PREFIX}api:v1`], RepoDigests: [], Size: 400 },
  { Id: 'sha256:old', RepoTags: [`${PREFIX}api:v0`, `${PREFIX}api:v0-rc`], RepoDigests: [], Size: 300 },
  { Id: 'sha256:orphan', RepoTags: null, RepoDigests: [], Size: 200 },
  { Id: 'sha256:stopped', RepoTags: ['shop:1'], RepoDigests: [], Size: 100 },
];
const HOST_REPLY = `{"refs":["${PREFIX}api:v2","${PREFIX}api:v1"],"complete":true}\n`;
const base = (over: FakeRoutes = {}): FakeRoutes => ({
  'GET /images/json': { status: 200, body: IMAGES },
  'GET /containers/json?all=1': { status: 200, body: [{ ImageID: 'sha256:stopped' }] },
  ...over,
});
const deletes = (docker: FakeDocker): string[] => docker.calls.filter((c) => c.startsWith('DELETE'));
const codeOf = async (p: Promise<unknown>): Promise<string> => ((await p.catch((e: unknown) => e)) as GatekeeperError).code;

describe('planFreeSpaceNow', () => {
  it('keeps every image of the previous release and the one of a stopped container', async () => {
    fake = await startFakeDocker(base());
    const plan = await planFreeSpaceNow(fake.socket, await startRelay(HOST_REPLY));
    expect(plan.images.map((i) => i.id)).toEqual(['sha256:old', 'sha256:orphan']);
    expect(plan.totalBytes).toBe(500);
    expect(deletes(fake)).toEqual([]);
  });
});

describe('freeSpace', () => {
  it('removes each tag of a candidate, and the image by id when it has no tag', async () => {
    fake = await startFakeDocker(base({
      [`DELETE /images/${PREFIX}api:v0?noprune=false`]: { status: 200, body: [] },
      [`DELETE /images/${PREFIX}api:v0-rc?noprune=false`]: { status: 200, body: [] },
      'DELETE /images/sha256:orphan?noprune=false': { status: 200, body: [] },
    }));
    const result = await freeSpace(fake.socket, await startRelay(HOST_REPLY));
    expect(result).toEqual({ removed: 2, skipped: 0, freedBytes: 500 });
    expect(deletes(fake)).toEqual([
      `DELETE /images/${PREFIX}api:v0?noprune=false`,
      `DELETE /images/${PREFIX}api:v0-rc?noprune=false`,
      'DELETE /images/sha256:orphan?noprune=false',
    ]);
  });

  it('counts a refusal from Docker (409) as skipped and goes on', async () => {
    fake = await startFakeDocker(base({
      [`DELETE /images/${PREFIX}api:v0?noprune=false`]: { status: 409, body: { message: 'in use' } },
      [`DELETE /images/${PREFIX}api:v0-rc?noprune=false`]: { status: 409, body: { message: 'in use' } },
      'DELETE /images/sha256:orphan?noprune=false': { status: 200, body: [] },
    }));
    expect(await freeSpace(fake.socket, await startRelay(HOST_REPLY))).toEqual({ removed: 1, skipped: 1, freedBytes: 200 });
  });

  it('deletes nothing when the host socket does not answer', async () => {
    fake = await startFakeDocker(base());
    expect(await codeOf(freeSpace(fake.socket, join(tmpTree({}), 'none.sock')))).toBe('GK_FREE_SPACE_UNSAFE');
    expect(fake.calls).toEqual([]);
  });

  it('never forces, and never touches volumes, containers or the build cache', async () => {
    fake = await startFakeDocker(base({
      [`DELETE /images/${PREFIX}api:v0?noprune=false`]: { status: 200, body: [] },
      [`DELETE /images/${PREFIX}api:v0-rc?noprune=false`]: { status: 200, body: [] },
      'DELETE /images/sha256:orphan?noprune=false': { status: 200, body: [] },
    }));
    await freeSpace(fake.socket, await startRelay(HOST_REPLY));
    expect(fake.calls.filter((c) => c.includes('force'))).toEqual([]);
    for (const call of fake.calls) {
      expect(call).toMatch(/^(GET \/images\/json|GET \/containers\/json\?all=1|DELETE \/images\/\S+\?noprune=false)$/);
    }
  });

  it('removes nothing from a plan that protects everything', async () => {
    fake = await startFakeDocker(base({ 'GET /images/json': { status: 200, body: [IMAGES[0]] } }));
    expect(await freeSpace(fake.socket, await startRelay(HOST_REPLY))).toEqual({ removed: 0, skipped: 0, freedBytes: 0 });
    expect(deletes(fake)).toEqual([]);
  });

  it('is GK_DOCKER when Docker fails with something other than a refusal', async () => {
    fake = await startFakeDocker(base({ [`DELETE /images/${PREFIX}api:v0?noprune=false`]: { status: 500 } }));
    expect(await codeOf(freeSpace(fake.socket, await startRelay(HOST_REPLY)))).toBe('GK_DOCKER');
  });
});
