import type { TrustMaterial } from '@sigstore/verify';
import { InstallerError, type InstallerErrorCode } from '../errors.ts';
import { deliveryRef } from '../registry/delivery-ref.ts';
import type { RegistryClient } from '../registry/registry-client.ts';
import type { JobDeps } from '../run-job.ts';
import { fetchBundles } from './fetch-bundles.ts';
import { assertSigner } from './signer-policy.ts';
import { verifyBundle } from './verify-bundle.ts';

// For everything together, registry and trust roots: the caller has a name within a minute.
const TOTAL_MS = 55_000;

/** Gives up on `work` at the deadline and names what did not arrive. */
function by<T>(deadline: number, work: Promise<T>, code: InstallerErrorCode): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new InstallerError(code));
    }, deadline - Date.now());
    void work.then(resolve, reject).finally(() => {
      clearTimeout(timer);
    });
  });
}

/** One attestation that meets everything is enough. Otherwise the error of the last one. */
function assertOneIsGood(bundles: unknown[], trust: TrustMaterial, want: Parameters<typeof assertSigner>[1]): void {
  let refusal: unknown = new InstallerError('ATTESTATION_MISSING');
  for (const bundle of bundles) {
    try {
      assertSigner(verifyBundle(bundle, trust), want);
      return;
    } catch (error) {
      refusal = error;
    }
  }
  throw refusal;
}

export function createDeliveryCheck(deps: { client: RegistryClient; loadTrust: () => Promise<TrustMaterial> }): JobDeps['checkDelivery'] {
  return async ({ repository, digest }, conf) => {
    const deadline = Date.now() + TOTAL_MS;
    const ref = deliveryRef(repository, digest);
    const bundles = await by(deadline, fetchBundles(deps.client, ref), 'REGISTRY_UNAVAILABLE');
    const roots = deps.loadTrust().catch(() => {
      throw new InstallerError('ATTESTATION_ROOT_UNAVAILABLE');
    });
    const trust = await by(deadline, roots, 'ATTESTATION_ROOT_UNAVAILABLE');
    assertOneIsGood(bundles, trust, { ref, ownerId: conf.ownerId });
  };
}
