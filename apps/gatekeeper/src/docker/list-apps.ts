import type { AppInfo } from '@vigia/shared';
import { type InspectResult, appInfoFromInspect } from './app-info.ts';
import { dockerJson } from './docker-request.ts';

interface ListEntry {
  Names: string[];
  Image: string;
  State: string;
}

/** Lists every container (running or not) with health, restart count and the manageable label. */
export async function listApps(socket: string): Promise<AppInfo[]> {
  const entries = await dockerJson<ListEntry[]>(socket, 'GET', '/containers/json?all=1');
  return Promise.all(
    entries.map(async (entry) => {
      const name = (entry.Names[0] ?? '').replace(/^\//, '');
      const inspect = await dockerJson<InspectResult>(socket, 'GET', `/containers/${encodeURIComponent(name)}/json`);
      return appInfoFromInspect(inspect, { name, image: entry.Image, state: entry.State });
    }),
  );
}
