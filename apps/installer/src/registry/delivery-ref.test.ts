import { describe, expect, it } from 'vitest';
import { deliveryRef } from './delivery-ref.ts';

const digest = `sha256:${'a'.repeat(64)}`;

describe('deliveryRef', () => {
  it('splits the repository and writes it in lower case for the registry', () => {
    expect(deliveryRef('SomeOne/My.App', digest)).toEqual({ owner: 'someone', repo: 'my.app', digest });
  });

  it.each(['latest', 'v1.0.0', `sha256:${'a'.repeat(63)}`, `sha256:${'A'.repeat(64)}`, `${digest}x`])('refuses %s: only an exact digest', (tag) => {
    expect(() => deliveryRef('someone/app', tag)).toThrow('REQUEST_INVALID');
  });

  it.each(['app', 'a/b/c', '/app', 'someone/', 'someone/..', 'some one/app'])('refuses the repository %s', (repository) => {
    expect(() => deliveryRef(repository, digest)).toThrow('REQUEST_INVALID');
  });
});
