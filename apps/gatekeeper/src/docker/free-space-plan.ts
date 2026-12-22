export interface DockerImage {
  Id: string;
  RepoTags?: string[] | null;
  RepoDigests?: string[] | null;
  Size: number;
}

export interface FreeSpaceCandidate {
  id: string;
  tags: string[];
  sizeBytes: number;
}

const VIGIA_PREFIX = 'ghcr.io/ariinromeror/vigia-';
const PLACEHOLDER = '<none>:<none>';

/** Splits `name[:tag][@digest]`: the tag is a colon after the last slash. A reference with neither means `:latest`. */
function splitRef(ref: string): { name: string; tag: string | null; digest: string | null } {
  const [head = '', digest = null] = ref.split('@');
  const colon = head.lastIndexOf(':');
  const hasTag = colon > head.lastIndexOf('/');
  const name = hasTag ? head.slice(0, colon) : head;
  const tag = hasTag ? head.slice(colon + 1) : digest === null ? 'latest' : null;
  return { name, tag, digest };
}

/** Everything that says "this image is needed": exact tags and digests the host and the containers name. */
function protectedRefs(inUse: string[]): { tags: Set<string>; digests: Set<string> } {
  const tags = new Set<string>();
  const digests = new Set<string>();
  for (const ref of inUse) {
    const { name, tag, digest } = splitRef(ref);
    if (tag !== null) tags.add(`${name}:${tag}`);
    if (digest !== null) digests.add(`${name}@${digest}`);
  }
  return { tags, digests };
}

/**
 * Pure rule of what may be freed: only images, never one that a container (running or not) or the
 * installed or previous version uses. With an incomplete list every Vigia image stays.
 */
export function planFreeSpace(
  images: DockerImage[],
  containers: { ImageID: string }[],
  inUse: { refs: string[]; complete: boolean },
): { images: FreeSpaceCandidate[]; totalBytes: number } {
  const usedIds = new Set(containers.map((c) => c.ImageID));
  const keep = protectedRefs(inUse.refs);
  const candidates: FreeSpaceCandidate[] = [];
  for (const image of images) {
    const tags = (image.RepoTags ?? []).filter((t) => t !== PLACEHOLDER);
    const digests = image.RepoDigests ?? [];
    const isUsed =
      usedIds.has(image.Id) ||
      tags.some((t) => keep.tags.has(t)) ||
      digests.some((d) => keep.digests.has(d)) ||
      (!inUse.complete && [...tags, ...digests].some((r) => r.startsWith(VIGIA_PREFIX)));
    if (!isUsed) candidates.push({ id: image.Id, tags, sizeBytes: image.Size });
  }
  return { images: candidates, totalBytes: candidates.reduce((sum, c) => sum + c.sizeBytes, 0) };
}
