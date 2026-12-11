import type { ServerResponse } from 'node:http';
import { GatekeeperError } from '../errors.ts';
import type { StreamResult } from './stream-result.ts';

/**
 * Sends a stream result as ndjson (one JSON item per line, chunked).
 * When the client goes away `abort` fires so the source (a Docker request) is closed.
 * A failure after the answer started ends the stream and is logged with its code.
 */
export async function sendStream(res: ServerResponse, opName: string, result: StreamResult, abort: AbortController): Promise<void> {
  res.on('close', () => {
    abort.abort();
  });
  res.writeHead(200, { 'content-type': 'application/x-ndjson', 'transfer-encoding': 'chunked' });
  res.flushHeaders();
  try {
    for await (const item of result.items) {
      if (abort.signal.aborted) return;
      if (!res.write(`${JSON.stringify(item)}\n`)) {
        await new Promise<void>((resolve) => {
          res.once('drain', resolve);
          res.once('close', resolve);
        });
      }
    }
  } catch (err) {
    if (!abort.signal.aborted) {
      const code = err instanceof GatekeeperError ? err.code : 'GK_DOCKER';
      console.error(`gatekeeper: stream ${opName} failed [${code}]: ${err instanceof Error ? err.message : String(err)}`);
    }
  } finally {
    res.end();
  }
}
