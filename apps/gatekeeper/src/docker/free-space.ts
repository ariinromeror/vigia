import { GatekeeperError } from '../errors.ts';
import { dockerJson, dockerRequest } from './docker-request.ts';
import { type DockerImage, type FreeSpaceCandidate, planFreeSpace } from './free-space-plan.ts';
import { readImagesInUse } from './images-in-use.ts';

export interface FreeSpacePlan {
  images: FreeSpaceCandidate[];
  totalBytes: number;
}

/** The image name in a URL path: slashes stay, `:` and `@` stay readable (Docker accepts both). */
function imagePath(ref: string): string {
  const encoded = ref.split('/').map(encodeURIComponent).join('/');
  return `/images/${encoded.replaceAll('%3A', ':').replaceAll('%40', '@')}?noprune=false`;
}

/** Asks the host first: without its answer nothing is listed, so nothing can be deleted by mistake. */
export async function planFreeSpaceNow(socket: string, inUseSocket: string): Promise<FreeSpacePlan> {
  const inUse = await readImagesInUse(inUseSocket);
  const images = await dockerJson<DockerImage[]>(socket, 'GET', '/images/json');
  const containers = await dockerJson<{ ImageID: string }[]>(socket, 'GET', '/containers/json?all=1');
  return planFreeSpace(images, containers, inUse);
}

/** Removes one tag (or id) without force. `busy` is Docker saying no (409): the image stays. */
async function removeRef(socket: string, ref: string): Promise<'removed' | 'busy'> {
  const res = await dockerRequest(socket, 'DELETE', imagePath(ref));
  res.resume();
  const status = res.statusCode ?? 0;
  if (status === 409) return 'busy';
  if (status === 404 || (status >= 200 && status < 300)) return 'removed';
  throw new GatekeeperError('GK_DOCKER', `docker: removing an image answered ${String(status)}`);
}

/** Plans again at this moment and removes the candidates, tag by tag, never forcing anything. */
export async function freeSpace(
  socket: string,
  inUseSocket: string,
): Promise<{ removed: number; skipped: number; freedBytes: number }> {
  const plan = await planFreeSpaceNow(socket, inUseSocket);
  const result = { removed: 0, skipped: 0, freedBytes: 0 };
  for (const image of plan.images) {
    let busy = false;
    for (const ref of image.tags.length > 0 ? image.tags : [image.id]) {
      if ((await removeRef(socket, ref)) === 'busy') busy = true;
    }
    if (busy) {
      result.skipped += 1;
    } else {
      result.removed += 1;
      result.freedBytes += image.sizeBytes;
    }
  }
  return result;
}
