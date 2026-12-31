import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { finish, main, PATHS, readRequestBytes } from './main.ts';

const requestId = '3b241101-e2bb-4255-8caf-4136c566a962';
const closePublic = JSON.stringify({ job: 'close-public', requestId });
const NOT_READY = '{"ok":false,"error":"NOT_READY"}\n';

async function* chunks(...parts: string[]) {
  for (const part of parts) yield await Promise.resolve(Buffer.from(part));
}

describe('main', () => {
  it('reads the request and answers one line', async () => {
    await expect(main(chunks(closePublic.slice(0, 10), closePublic.slice(10)), {})).resolves.toBe(NOT_READY);
  });

  it('stops reading once the request is too large', async () => {
    let pulled = 0;
    async function* endless() {
      for (;;) {
        pulled += 1;
        yield await Promise.resolve(Buffer.alloc(8192, 'x'));
      }
    }
    await expect(readRequestBytes(endless())).resolves.toHaveLength(24_576);
    expect(pulled).toBe(3);
  });

  it('answers UNEXPECTED when the input breaks', async () => {
    async function* broken(): AsyncGenerator<Buffer> {
      yield await Promise.reject(new Error('gone'));
    }
    await expect(main(broken(), {})).resolves.toBe('{"ok":false,"error":"UNEXPECTED"}\n');
  });

  it('a job that needs the conf refuses without a good one', async () => {
    const remove = JSON.stringify({ job: 'remove', requestId, id: 'my-app' });
    const paths = { ...PATHS, conf: '/nonexistent/programs.conf' };
    await expect(main(chunks(remove), {}, paths)).resolves.toBe('{"ok":false,"error":"CONF_INVALID"}\n');
  });

  it('keeps its files where only root can read them', () => {
    expect(PATHS).toEqual({ conf: '/etc/vigia/programs.conf', key: '/etc/vigia/installer/code.key', state: '/state/code-state.json' });
  });

  it('ends the process once the answer is written, whatever is still running', () => {
    const done: string[] = [];
    const out = {
      write: (line: string, written: () => void) => {
        done.push(line);
        written();
      },
    };
    finish(NOT_READY, out, () => done.push('exit'));
    expect(done).toEqual([NOT_READY, 'exit']);
  });

  it('runs as a program from standard input', () => {
    const run = spawnSync(process.execPath, [fileURLToPath(new URL('./main.ts', import.meta.url))], { input: `${closePublic}\n`, encoding: 'utf8' });
    expect(run.stdout).toBe(NOT_READY);
    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
  });
});
