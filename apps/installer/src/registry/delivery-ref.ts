import { InstallerError } from '../errors.ts';

export interface DeliveryRef {
  owner: string;
  repo: string;
  digest: string;
}

const REPOSITORY = /^([a-z0-9][a-z0-9-]{0,38})\/(?!\.{1,2}$)([a-z0-9._-]{1,100})$/;
const DIGEST = /^sha256:[0-9a-f]{64}$/;

/** What to ask the registry for. Only an exact digest: a tag can be moved to other content. */
export function deliveryRef(repository: string, digest: string): DeliveryRef {
  const [, owner, repo] = REPOSITORY.exec(repository.toLowerCase()) ?? [];
  if (owner === undefined || repo === undefined || !DIGEST.test(digest)) throw new InstallerError('REQUEST_INVALID');
  return { owner, repo, digest };
}
