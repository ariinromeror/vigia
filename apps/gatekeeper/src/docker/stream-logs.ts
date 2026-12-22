import { type LogLine, AppNameSchema } from '@vigia/shared';
import { GatekeeperError } from '../errors.ts';
import type { InspectResult } from './app-info.ts';
import { dockerJson, dockerRequest } from './docker-request.ts';
import { createLogDemuxer } from './log-demux.ts';

/** Follows the logs of one container as LogLine objects. With `sinceS` (unix seconds) it replays everything since then. With `follow=false` it ends by itself after the last line. Aborting `signal` closes the Docker request. */
export async function* streamLogs(
  socket: string,
  name: string,
  tail: number,
  signal?: AbortSignal,
  sinceS?: number,
  follow = true,
): AsyncGenerator<LogLine> {
  if (!AppNameSchema.safeParse(name).success) throw new GatekeeperError('GK_BAD_BODY', 'app name is not valid');
  const inspect = await dockerJson<InspectResult & { Config?: { Tty?: boolean } }>(socket, 'GET', `/containers/${name}/json`);
  const range = sinceS === undefined ? `tail=${String(tail)}` : `tail=all&since=${String(sinceS)}`;
  const path = `/containers/${name}/logs?stdout=1&stderr=1&timestamps=1&${range}&follow=${follow ? '1' : '0'}`;
  const res = await dockerRequest(socket, 'GET', path, signal === undefined ? {} : { signal });
  const status = res.statusCode ?? 0;
  if (status === 404) {
    res.destroy();
    throw new GatekeeperError('GK_APP_NOT_FOUND', `docker: GET ${path} found nothing`);
  }
  if (status !== 200) {
    res.destroy();
    throw new GatekeeperError('GK_DOCKER', `docker: GET ${path} answered ${String(status)}`);
  }
  const demux = createLogDemuxer(inspect.Config?.Tty === true);
  res.on('error', (cause: Error) => demux.destroy(cause));
  res.pipe(demux);
  try {
    for await (const line of demux) yield line as LogLine;
  } catch (cause) {
    if (cause instanceof GatekeeperError) throw cause;
    if (signal?.aborted === true) throw cause;
    throw new GatekeeperError('GK_DOCKER', `docker: log stream of ${name} broke`, { cause });
  } finally {
    res.destroy();
  }
}
