import { z } from 'zod';
import { InstallerError } from '../errors.ts';
import type { DeliveryRef } from '../registry/delivery-ref.ts';
import { RegistryNotFound, type RegistryClient } from '../registry/registry-client.ts';

export const PROVENANCE_TYPE = 'https://slsa.dev/provenance/v1';
const MAX_BUNDLES = 20;

// Strict digests: they become part of the next address.
const digest = z.string().regex(/^sha256:[0-9a-f]{64}$/);
const Index = z.object({
  manifests: z.array(z.object({ digest, annotations: z.record(z.string(), z.string()).optional() })),
});
const Manifest = z.object({ layers: z.tuple([z.object({ digest })], z.unknown()) });

function shaped<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new InstallerError('REGISTRY_UNAVAILABLE');
  return result.data;
}

async function readIndex(client: RegistryClient, ref: DeliveryRef) {
  try {
    return shaped(Index, await client.json(ref, `manifests/${ref.digest.replace(':', '-')}`));
  } catch (error) {
    throw error instanceof RegistryNotFound ? new InstallerError('ATTESTATION_MISSING') : error;
  }
}

function parseBundle(bytes: Buffer): unknown {
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    throw new InstallerError('REGISTRY_UNAVAILABLE');
  }
}

/** The provenance attestations the registry keeps next to a digest, under the tag sha256-<hex>. */
export async function fetchBundles(client: RegistryClient, ref: DeliveryRef): Promise<unknown[]> {
  const index = await readIndex(client, ref);
  const provenance = index.manifests
    .filter((entry) => entry.annotations?.['dev.sigstore.bundle.predicateType'] === PROVENANCE_TYPE)
    .slice(0, MAX_BUNDLES);
  if (provenance.length === 0) throw new InstallerError('ATTESTATION_MISSING');
  const bundles: unknown[] = [];
  for (const entry of provenance) {
    const manifest = shaped(Manifest, await client.json(ref, `manifests/${entry.digest}`));
    bundles.push(parseBundle(await client.blob(ref, manifest.layers[0].digest)));
  }
  return bundles;
}
