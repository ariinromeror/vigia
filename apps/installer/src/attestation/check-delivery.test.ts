import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProgramsConf } from '../config/programs-conf.ts';
import { createRegistryClient } from '../registry/registry-client.ts';
import { runJob } from '../run-job.ts';
import { realBundle, realTrust, REAL_DIGEST, REAL_OWNER_ID, tamperedBundle } from '../test-support/attestation-fixture.ts';
import { codeAt, enrolled, NOW } from '../test-support/code-fixture.ts';
import { fakeRegistry, silentFetch } from '../test-support/fake-registry.ts';
import { createDeliveryCheck } from './check-delivery.ts';
import { verifyBundle } from './verify-bundle.ts';

// The real function unless a test says otherwise: no real attestation passes the policy until block 2.
vi.mock('./verify-bundle.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('./verify-bundle.ts')>();
  return { verifyBundle: vi.fn(real.verifyBundle) };
});

const CONF: ProgramsConf = { ownerLogin: 'ariinromeror', ownerId: REAL_OWNER_ID, memoryTotalMb: 1800, memoryKeepFreeMb: 400, diskKeepFreeGb: 10 };
const delivery = { repository: 'ariinromeror/vigia', digest: REAL_DIGEST };
const loadTrust = () => Promise.resolve(realTrust());

function checkWith(bundles: unknown[], trust = loadTrust) {
  const registry = fakeRegistry(REAL_DIGEST, bundles.map((bundle) => ({ bundle })));
  return createDeliveryCheck({ client: createRegistryClient(registry.fetchFn), loadTrust: trust });
}

afterEach(() => {
  vi.useRealTimers();
});

describe('createDeliveryCheck', () => {
  it('one good attestation among bad ones is enough', async () => {
    vi.mocked(verifyBundle)
      .mockImplementationOnce(() => {
        throw new Error('broken');
      })
      .mockImplementationOnce(() => ({
        signer: 'https://github.com/ariinromeror/vigia/.github/workflows/program-delivery.yml@refs/tags/delivery-v1.0.0',
        issuer: 'https://token.actions.githubusercontent.com',
        runner: 'github-hosted',
        repository: 'https://github.com/ariinromeror/vigia',
        ref: 'refs/heads/main',
        ownerId: REAL_OWNER_ID,
        trigger: 'push',
        subjects: [REAL_DIGEST],
      }));
    await expect(checkWith([{ n: 1 }, { n: 2 }])(delivery, CONF)).resolves.toBeUndefined();
  });

  it('when none is good, the error of the last one is the answer', async () => {
    await expect(checkWith([realBundle(), tamperedBundle()])(delivery, CONF)).rejects.toThrow('ATTESTATION_INVALID');
    await expect(checkWith([tamperedBundle(), realBundle()])(delivery, CONF)).rejects.toThrow('ATTESTATION_WRONG_WORKFLOW');
  });

  it('a good attestation behind 25 rubbish ones is refused, never guessed', async () => {
    const calls = vi.mocked(verifyBundle).mock.calls.length;
    const rubbish = Array.from({ length: 25 }, (_, n) => ({ n }));
    await expect(checkWith([...rubbish, realBundle()])(delivery, CONF)).rejects.toThrow('ATTESTATION_INVALID');
    expect(vi.mocked(verifyBundle).mock.calls.length - calls).toBe(20);
  });

  it('trust roots that do not load end as ATTESTATION_ROOT_UNAVAILABLE', async () => {
    const check = checkWith([realBundle()], () => Promise.reject(new Error('offline')));
    await expect(check(delivery, CONF)).rejects.toThrow('ATTESTATION_ROOT_UNAVAILABLE');
  });

  it('trust roots that never arrive are given up in under 60 seconds', async () => {
    vi.useFakeTimers();
    const check = checkWith([realBundle()], () => new Promise(() => undefined));
    const result = expect(check(delivery, CONF)).rejects.toThrow('ATTESTATION_ROOT_UNAVAILABLE');
    await vi.advanceTimersByTimeAsync(59_000);
    await result;
  });

  it('a slow registry is given up in under 60 seconds', async () => {
    vi.useFakeTimers();
    const registry = fakeRegistry(REAL_DIGEST, Array.from({ length: 20 }, (_, n) => ({ bundle: { n } })));
    const slow: typeof fetch = async (input, init) => {
      await new Promise((resolve) => setTimeout(resolve, 15_000));
      return registry.fetchFn(input, init);
    };
    const check = createDeliveryCheck({ client: createRegistryClient(slow), loadTrust });
    const result = expect(check(delivery, CONF)).rejects.toThrow('REGISTRY_UNAVAILABLE');
    await vi.advanceTimersByTimeAsync(59_000);
    await result;
  });

  it('a registry that never answers ends as REGISTRY_UNAVAILABLE', async () => {
    vi.useFakeTimers();
    const check = createDeliveryCheck({ client: createRegistryClient(silentFetch), loadTrust });
    const result = expect(check(delivery, CONF)).rejects.toThrow('REGISTRY_UNAVAILABLE');
    await vi.advanceTimersByTimeAsync(59_000);
    await result;
  });

  it('a request with a good code and a bad signature is refused by name', async () => {
    const fx = enrolled();
    const request = {
      job: 'install',
      requestId: '3b241101-e2bb-4255-8caf-4136c566a962',
      code: codeAt(fx.secret, NOW),
      id: 'my-app',
      repository: delivery.repository,
      delivery: delivery.digest,
      visibility: 'private',
      settings: {},
    };
    const answer = await runJob(Buffer.from(JSON.stringify(request)), {
      now: () => NOW,
      conf: () => CONF,
      facts: { firewall: true, disk: true, freeGb: 82 },
      keyPath: fx.keyPath,
      statePath: fx.statePath,
      checkDelivery: checkWith([tamperedBundle()]),
    });
    expect(answer).toEqual({ ok: false, error: 'ATTESTATION_INVALID' });
  });
});
