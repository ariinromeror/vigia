import { mkdir, mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pruneLocal } from './local-prune.ts';

const DAY = 86_400_000;
const now = new Date('2026-12-13T04:00:00Z');
let dir = '';
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'vigia-prune-'));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

async function touch(name: string, daysOld: number): Promise<void> {
  await writeFile(join(dir, name), 'x');
  const when = new Date(now.getTime() - daysOld * DAY);
  await utimes(join(dir, name), when, when);
}

describe('pruneLocal', () => {
  it('prune keeps 14 days and ignores foreign files', async () => {
    await touch('vigia-2026-12-12.tar.age', 1);
    await touch('vigia-2026-11-29.tar.age', 14);
    await touch('vigia-2026-11-28.tar.age', 15);
    await touch('vigia-2026-10-01.tar.age', 70);
    await touch('notes.txt', 400);
    await touch('vigia-2026-10-01.tar', 400);
    await touch('other-2026-10-01.tar.age', 400);
    await mkdir(join(dir, 'vigia-2026-01-01.tar.age'));
    const deleted = await pruneLocal(dir, now);
    expect(deleted.sort()).toEqual(['vigia-2026-10-01.tar.age', 'vigia-2026-11-28.tar.age']);
    expect((await readdir(dir)).sort()).toEqual([
      'notes.txt',
      'other-2026-10-01.tar.age',
      'vigia-2026-01-01.tar.age',
      'vigia-2026-10-01.tar',
      'vigia-2026-11-29.tar.age',
      'vigia-2026-12-12.tar.age',
    ]);
  });

  it('returns nothing when the folder does not exist yet', async () => {
    expect(await pruneLocal(join(dir, 'missing'), now)).toEqual([]);
  });
});
