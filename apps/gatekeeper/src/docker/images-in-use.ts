import { GatekeeperError } from '../errors.ts';
import { readRelayAnswer } from '../host/relay-answer.ts';

const ANSWER_TIMEOUT_MS = 15_000;

export interface ImagesInUse {
  refs: string[];
  /** False when the host could not work out every image of the installed and the previous version. */
  complete: boolean;
}

const fail = (why: string, cause?: unknown): GatekeeperError =>
  new GatekeeperError('GK_FREE_SPACE_UNSAFE', `images-in-use: ${why}`, { cause });

/** Asks the host which images the installed and the previous version use. Any doubt means nothing is deleted. */
export async function readImagesInUse(socketPath: string): Promise<ImagesInUse> {
  const answer = (await readRelayAnswer(socketPath, ANSWER_TIMEOUT_MS, fail)) as { refs?: unknown; complete?: unknown } | null;
  const { refs, complete } = answer ?? {};
  if (!Array.isArray(refs) || !refs.every((r) => typeof r === 'string') || typeof complete !== 'boolean') {
    throw fail('the host answer is not a list of images');
  }
  return { refs, complete };
}
