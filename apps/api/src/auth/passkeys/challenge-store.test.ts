import { describe, expect, it } from 'vitest';
import { CHALLENGE_TTL_MS, MAX_PENDING, createChallengeStore } from './challenge-store.ts';

const setup = () => {
  const clock = { now: 1_000_000 };
  return { clock, store: createChallengeStore(() => clock.now) };
};

describe('challenge store', () => {
  it('gives a challenge back once, to its owner', () => {
    const { store } = setup();
    store.issue('c1', 'me');
    expect(store.take('c1', 'me')).toBe(true);
    expect(store.take('c1', 'me')).toBe(false);
  });

  it('an unknown challenge is refused', () => {
    expect(setup().store.take('nope', 'me')).toBe(false);
  });

  it('another owner is refused and the challenge is gone for the real owner too', () => {
    const { store } = setup();
    store.issue('c1', 'me');
    expect(store.take('c1', 'someone-else')).toBe(false);
    expect(store.take('c1', 'me')).toBe(false);
  });

  it('is valid for 5 minutes and expires one second later', () => {
    const a = setup();
    a.store.issue('c1', 'me');
    a.clock.now += CHALLENGE_TTL_MS;
    expect(a.store.take('c1', 'me')).toBe(true);
    const b = setup();
    b.store.issue('c1', 'me');
    b.clock.now += CHALLENGE_TTL_MS + 1000;
    expect(b.store.take('c1', 'me')).toBe(false);
  });

  it('the 201st pending challenge pushes out the oldest', () => {
    const { store, clock } = setup();
    for (let i = 0; i < MAX_PENDING; i += 1) {
      store.issue(`c${String(i)}`, 'me');
      clock.now += 1;
    }
    store.issue('newest', 'me');
    expect(store.take('c0', 'me')).toBe(false);
    expect(store.take('c1', 'me')).toBe(true);
    expect(store.take('newest', 'me')).toBe(true);
  });
});
