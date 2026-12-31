import { describe, expect, it } from 'vitest';
import { createRegistryClient } from '../registry/registry-client.ts';
import { fakeRegistry, PROVENANCE } from '../test-support/fake-registry.ts';
import { fetchBundles } from './fetch-bundles.ts';

const ref = { owner: 'someone', repo: 'app', digest: `sha256:${'a'.repeat(64)}` };
const clientFor = (registry: { fetchFn: typeof fetch }) => createRegistryClient(registry.fetchFn);

describe('fetchBundles', () => {
  it('reads only the provenance attestations of the digest', async () => {
    const registry = fakeRegistry(ref.digest, [{ bundle: { n: 1 }, type: 'https://spdx.dev/Document' }, { bundle: { n: 2 }, type: PROVENANCE }]);
    await expect(fetchBundles(clientFor(registry), ref)).resolves.toEqual([{ n: 2 }]);
  });

  it('reads 20 at most', async () => {
    const registry = fakeRegistry(ref.digest, Array.from({ length: 25 }, (_, n) => ({ bundle: { n } })));
    await expect(fetchBundles(clientFor(registry), ref)).resolves.toHaveLength(20);
  });

  it('no attestation tag ends as ATTESTATION_MISSING', async () => {
    const registry = fakeRegistry(`sha256:${'b'.repeat(64)}`, [{ bundle: {} }]);
    await expect(fetchBundles(clientFor(registry), ref)).rejects.toThrow('ATTESTATION_MISSING');
  });

  it('a tag without any provenance ends as ATTESTATION_MISSING', async () => {
    const registry = fakeRegistry(ref.digest, [{ bundle: {}, type: 'https://spdx.dev/Document' }]);
    await expect(fetchBundles(clientFor(registry), ref)).rejects.toThrow('ATTESTATION_MISSING');
  });

  it.each([
    ['an index without a list', {}],
    ['a digest that is a path', { manifests: [{ digest: '../../token', annotations: { 'dev.sigstore.bundle.predicateType': PROVENANCE } }] }],
  ])('%s is REGISTRY_UNAVAILABLE', async (_name, index) => {
    const client = { json: () => Promise.resolve(index), blob: () => Promise.resolve(Buffer.from('{}')) };
    await expect(fetchBundles(client, ref)).rejects.toThrow('REGISTRY_UNAVAILABLE');
  });

  it('a blob that is not JSON is REGISTRY_UNAVAILABLE', async () => {
    const digest = `sha256:${'c'.repeat(64)}`;
    const index = { manifests: [{ digest, annotations: { 'dev.sigstore.bundle.predicateType': PROVENANCE } }] };
    const client = {
      json: (_ref: unknown, path: string) => Promise.resolve(path.endsWith(digest) ? { layers: [{ digest }] } : index),
      blob: () => Promise.resolve(Buffer.from('not json')),
    };
    await expect(fetchBundles(client, ref)).rejects.toThrow('REGISTRY_UNAVAILABLE');
  });
});
