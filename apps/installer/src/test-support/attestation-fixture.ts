import { readFileSync } from 'node:fs';
import { TrustedRoot } from '@sigstore/protobuf-specs';
import { toTrustMaterial } from '@sigstore/verify';

const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`../attestation/fixtures/${name}`, import.meta.url), 'utf8'));

/** The public attestation of the Vigía v2.0.1 release bundle, as GitHub serves it. */
export const realBundle = () =>
  fixture('vigia-v2.0.1.json') as {
    dsseEnvelope: { payload: string };
    verificationMaterial: { certificate: { rawBytes: string } };
  };
export const realTrust = () => toTrustMaterial(TrustedRoot.fromJSON(fixture('trusted-root.json')));
/** A real certificate that signed nothing here: Sigstore's own intermediate authority. */
export function otherCertificate(): string {
  const root = fixture('trusted-root.json') as { certificateAuthorities: { certChain: { certificates: { rawBytes: string }[] } }[] };
  return root.certificateAuthorities.at(-1)?.certChain.certificates[0]?.rawBytes ?? '';
}

export const REAL_DIGEST = 'sha256:9d81b5a24dcac87b5334ea7634617ac8ad99c0b76190f3cc9aab96074c7cefaf';
export const REAL_OWNER_ID = '208356562';

/** The same bundle claiming to be about another file: the signature no longer covers it. */
export function tamperedBundle() {
  const bundle = realBundle();
  const statement = JSON.parse(Buffer.from(bundle.dsseEnvelope.payload, 'base64').toString()) as { subject: { digest: { sha256: string } }[] };
  const [first] = statement.subject;
  if (first) first.digest.sha256 = '0'.repeat(64);
  bundle.dsseEnvelope.payload = Buffer.from(JSON.stringify(statement)).toString('base64');
  return bundle;
}
