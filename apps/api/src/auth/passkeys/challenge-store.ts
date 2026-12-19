export const CHALLENGE_TTL_MS = 5 * 60_000;
export const MAX_PENDING = 200;

export interface ChallengeStore {
  issue: (challenge: string, owner: string) => void;
  /** True once, for its owner and in time. Always forgets it. */
  take: (challenge: string, owner: string) => boolean;
}

/** Challenges waiting for their answer, in memory: a restart only makes the person ask again. */
export function createChallengeStore(clock: () => number): ChallengeStore {
  const pending = new Map<string, { owner: string; at: number }>();
  return {
    issue(challenge, owner) {
      // A Map keeps insertion order, so the first key is the oldest.
      while (pending.size >= MAX_PENDING) {
        const oldest = pending.keys().next();
        if (oldest.done) break;
        pending.delete(oldest.value);
      }
      pending.set(challenge, { owner, at: clock() });
    },
    take(challenge, owner) {
      const entry = pending.get(challenge);
      pending.delete(challenge);
      return entry !== undefined && entry.owner === owner && clock() - entry.at <= CHALLENGE_TTL_MS;
    },
  };
}
