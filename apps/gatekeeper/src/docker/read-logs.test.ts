import { afterEach, describe, expect, it } from 'vitest';
import { GatekeeperError } from '../errors.ts';
import { type FakeDocker, startFakeDocker } from '../test/docker-fake.ts';
import { readLogs } from './read-logs.ts';

let fake: FakeDocker | undefined;
afterEach(async () => {
  await fake?.close();
  fake = undefined;
});

const AT = '2026-05-01T10:00:00.000000000Z';

describe('readLogs', () => {
  it('returns the last lines with follow=0 and tail=200', async () => {
    fake = await startFakeDocker({
      'GET /containers/vigia-api/json': { status: 200, body: { Config: { Tty: true } } },
      'GET /containers/vigia-api/logs?stdout=1&stderr=1&timestamps=1&tail=200&follow=0': {
        status: 200,
        raw: Buffer.from(`${AT} one\n${AT} two\n`),
      },
    });
    const lines = await readLogs(fake.socket, 'vigia-api', 200);
    expect(lines.map((l) => l.text)).toEqual(['one', 'two']);
  });

  it('a bad name gives GK_BAD_BODY', async () => {
    await expect(readLogs('/none', '../etc', 200)).rejects.toMatchObject({ code: 'GK_BAD_BODY' });
    await expect(readLogs('/none', '../etc', 200)).rejects.toBeInstanceOf(GatekeeperError);
  });

  it('an unknown app gives GK_APP_NOT_FOUND', async () => {
    fake = await startFakeDocker({
      'GET /containers/ghost/json': { status: 200, body: { Config: { Tty: true } } },
      'GET /containers/ghost/logs?stdout=1&stderr=1&timestamps=1&tail=5&follow=0': { status: 404 },
    });
    await expect(readLogs(fake.socket, 'ghost', 5)).rejects.toMatchObject({ code: 'GK_APP_NOT_FOUND' });
  });
});
