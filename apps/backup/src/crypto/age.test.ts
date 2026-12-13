import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runCommand } from '../exec/run-command.ts';
import { fakeRun, fakeToolchain } from '../test-support/fakes.ts';
import { decryptFile, encryptFile } from './age.ts';

const hasAge =
  spawnSync('age', ['--version']).status === 0 && spawnSync('age-keygen', ['--version']).status === 0;

let dir = '';
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'vigia-age-'));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

function keygen(): { identity: string; recipient: string } {
  const out = spawnSync('age-keygen', [], { encoding: 'utf8' });
  const identity = /AGE-SECRET-KEY-\S+/.exec(out.stdout)?.[0] ?? '';
  const recipient = /age1\S+/.exec(out.stderr + out.stdout)?.[0] ?? '';
  return { identity, recipient };
}

describe('age with a fake binary', () => {
  it('encrypts for the recipient and returns the .age path', async () => {
    const { run, calls } = fakeRun(fakeToolchain());
    const out = await encryptFile(run, join(dir, 'vigia-2026-12-13.tar'), 'age1recipient');
    expect(out).toBe(join(dir, 'vigia-2026-12-13.tar.age'));
    expect(calls[0]?.args).toEqual(['-r', 'age1recipient', '-o', out, join(dir, 'vigia-2026-12-13.tar')]);
  });

  it('maps encrypt failures to BACKUP_ENCRYPT_FAILED', async () => {
    const { run } = fakeRun(() => ({ code: 1, stderr: 'bad recipient' }));
    await expect(encryptFile(run, '/x.tar', 'nope')).rejects.toMatchObject({
      code: 'BACKUP_ENCRYPT_FAILED',
    });
  });

  it('maps decrypt failures to RESTORE_DECRYPT_FAILED', async () => {
    const { run } = fakeRun(() => ({ code: 1, stderr: 'no identity matched' }));
    await expect(decryptFile(run, '/x.age', '/x.tar', 'AGE-SECRET-KEY-FAKE')).rejects.toMatchObject({
      code: 'RESTORE_DECRYPT_FAILED',
    });
  });
});

describe.skipIf(!hasAge)('age with the real binary', () => {
  it('encrypted file is not readable without identity', async () => {
    const mine = keygen();
    const other = keygen();
    await writeFile(join(dir, 'a.tar'), 'top secret plaintext');
    const enc = await encryptFile(runCommand, join(dir, 'a.tar'), mine.recipient);
    expect((await readFile(enc)).includes('top secret plaintext')).toBe(false);
    await expect(
      decryptFile(runCommand, enc, join(dir, 'out.tar'), other.identity),
    ).rejects.toMatchObject({ code: 'RESTORE_DECRYPT_FAILED' });
    await decryptFile(runCommand, enc, join(dir, 'out.tar'), mine.identity);
    expect(await readFile(join(dir, 'out.tar'), 'utf8')).toBe('top secret plaintext');
  });
});
