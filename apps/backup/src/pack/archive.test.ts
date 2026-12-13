import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runCommand } from '../exec/run-command.ts';
import { packTar, unpackTar } from './archive.ts';

let dir = '';
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'vigia-tar-'));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe('archive', () => {
  it('packs files and folders and unpacks them again', async () => {
    await mkdir(join(dir, 'in/codex-home'), { recursive: true });
    await writeFile(join(dir, 'in/vigia.dump'), 'dump');
    await writeFile(join(dir, 'in/codex-home/token'), 'tok');
    await packTar(runCommand, join(dir, 'in'), ['vigia.dump', 'codex-home'], join(dir, 'a.tar'));
    await mkdir(join(dir, 'out'));
    await unpackTar(runCommand, join(dir, 'a.tar'), join(dir, 'out'));
    expect(await readFile(join(dir, 'out/vigia.dump'), 'utf8')).toBe('dump');
    expect(await readFile(join(dir, 'out/codex-home/token'), 'utf8')).toBe('tok');
  });

  it('fails with BACKUP_DUMP_FAILED when a file is missing', async () => {
    await expect(
      packTar(runCommand, dir, ['missing'], join(dir, 'a.tar')),
    ).rejects.toMatchObject({ code: 'BACKUP_DUMP_FAILED' });
  });

  it('fails with RESTORE_CHECK_FAILED when the archive is not a tar', async () => {
    await writeFile(join(dir, 'x.tar'), 'not a tar');
    await expect(unpackTar(runCommand, join(dir, 'x.tar'), dir)).rejects.toMatchObject({
      code: 'RESTORE_CHECK_FAILED',
    });
  });
});
