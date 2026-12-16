import { AppNameSchema } from '@vigia/shared';
import { GatekeeperError } from '../errors.ts';
import type { InspectResult } from './app-info.ts';
import { dockerJson } from './docker-request.ts';
import { isPanelPiece } from './panel-guard.ts';

type Action = 'restart' | 'stop' | 'start';

async function act(socket: string, name: string, action: Action): Promise<void> {
  if (!AppNameSchema.safeParse(name).success) throw new GatekeeperError('GK_BAD_BODY', 'app name is not valid');
  const inspect = await dockerJson<InspectResult>(socket, 'GET', `/containers/${name}/json`);
  // Before the label, and on the inspected container: Docker also accepts an id instead of the name.
  if (isPanelPiece(inspect)) throw new GatekeeperError('GK_NOT_MANAGEABLE', `app ${name} is part of the panel`);
  if (inspect.Config?.Labels?.['vigia.manageable'] !== 'true') {
    throw new GatekeeperError('GK_NOT_MANAGEABLE', `app ${name} has no vigia.manageable=true label`);
  }
  // 304 means the container was already in that state: the goal is reached.
  await dockerJson(socket, 'POST', `/containers/${name}/${action}`, { accept: [304] });
}

export const restartApp = (socket: string, name: string): Promise<void> => act(socket, name, 'restart');
export const stopApp = (socket: string, name: string): Promise<void> => act(socket, name, 'stop');
export const startApp = (socket: string, name: string): Promise<void> => act(socket, name, 'start');
