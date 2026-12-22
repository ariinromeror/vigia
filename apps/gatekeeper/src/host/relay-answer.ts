import { createConnection } from 'node:net';
import type { GatekeeperError } from '../errors.ts';

const MAX_ANSWER_BYTES = 64 * 1024;

/**
 * Connects to a host socket, writes nothing and reads its one answer (a JSON line) until it closes.
 * `fail` builds the named error for the caller: no socket, too slow, too long or not JSON.
 */
export function readRelayAnswer(
  path: string,
  timeoutMs: number,
  fail: (why: string, cause?: unknown) => GatekeeperError,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = [];
    let size = 0;
    const conn = createConnection(path);
    const timer = setTimeout(() => {
      conn.destroy();
      reject(fail('the host did not answer in time'));
    }, timeoutMs);
    const end = (settle: () => void): void => {
      clearTimeout(timer);
      conn.destroy();
      settle();
    };
    conn.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_ANSWER_BYTES) end(() => { reject(fail('the host answer is too long')); });
      else parts.push(chunk);
    });
    conn.on('error', (cause) => { end(() => { reject(fail('could not reach the host socket', cause)); }); });
    conn.on('close', () => {
      end(() => {
        try {
          resolve(JSON.parse(Buffer.concat(parts).toString('utf8')) as unknown);
        } catch (cause) {
          reject(fail('the host answer is not JSON', cause));
        }
      });
    });
  });
}
