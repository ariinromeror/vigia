import { toTrustMaterial } from '@sigstore/verify';
import { TrustedRoot } from '@sigstore/protobuf-specs';
import { describe, expect, it } from 'vitest';
import { otherCertificate, realBundle, realTrust, REAL_DIGEST, REAL_OWNER_ID, tamperedBundle } from '../test-support/attestation-fixture.ts';
import { verifyBundle } from './verify-bundle.ts';

describe('verifyBundle', () => {
  it('the real v2.0.1 attestation verifies and says who signed it', () => {
    const identity = verifyBundle(realBundle(), realTrust());
    expect(identity).toEqual({
      signer: 'https://github.com/ariinromeror/vigia/.github/workflows/release.yml@refs/tags/v2.0.1',
      issuer: 'https://token.actions.githubusercontent.com',
      runner: 'github-hosted',
      repository: 'https://github.com/ariinromeror/vigia',
      ref: 'refs/tags/v2.0.1',
      ownerId: REAL_OWNER_ID,
      trigger: 'push',
      subjects: expect.arrayContaining([REAL_DIGEST]) as string[],
    });
  });

  it('one changed byte in the payload is refused', () => {
    expect(() => verifyBundle(tamperedBundle(), realTrust())).toThrow('ATTESTATION_INVALID');
  });

  it('a bundle with another certificate is refused', () => {
    const bundle = realBundle();
    expect(otherCertificate()).not.toBe(bundle.verificationMaterial.certificate.rawBytes);
    expect(otherCertificate()).not.toBe('');
    bundle.verificationMaterial.certificate.rawBytes = otherCertificate();
    expect(() => verifyBundle(bundle, realTrust())).toThrow('ATTESTATION_INVALID');
  });

  it('an empty trust root refuses everything', () => {
    const empty = toTrustMaterial(TrustedRoot.fromJSON({ tlogs: [], certificateAuthorities: [], ctlogs: [], timestampAuthorities: [] }));
    expect(() => verifyBundle(realBundle(), empty)).toThrow('ATTESTATION_INVALID');
  });

  // Its certificate expired ten minutes after signing: the time of the public log is what makes it count.
  it.each<[string, (entry: Record<string, unknown>, bundle: Record<string, Record<string, unknown>>) => void]>([
    ['without the public log', (_entry, bundle) => (bundle.verificationMaterial = { ...bundle.verificationMaterial, tlogEntries: [] })],
    ['with the time of the log moved a year', (entry) => (entry.integratedTime = String(Number(entry.integratedTime) + 31_536_000))],
    ['without the promise of the log', (entry) => delete entry.inclusionPromise],
    ['without the proof of the log', (entry) => delete entry.inclusionProof],
    ['with another payload type', (_entry, bundle) => (bundle.dsseEnvelope = { ...bundle.dsseEnvelope, payloadType: 'text/plain' })],
    ['without signatures', (_entry, bundle) => (bundle.dsseEnvelope = { ...bundle.dsseEnvelope, signatures: [] })],
  ])('the real attestation %s is refused', (_name, spoil) => {
    const bundle = realBundle() as unknown as Record<string, Record<string, unknown>>;
    const [entry] = bundle.verificationMaterial?.tlogEntries as Record<string, unknown>[];
    if (!entry) throw new Error('the fixture has no log entry');
    spoil(entry, bundle);
    expect(() => verifyBundle(bundle, realTrust())).toThrow('ATTESTATION_INVALID');
  });

  it.each([null, {}, 'text', { mediaType: 'application/vnd.dev.sigstore.bundle.v0.3+json' }])('%j is not a bundle', (value) => {
    expect(() => verifyBundle(value, realTrust())).toThrow('ATTESTATION_INVALID');
  });
});
