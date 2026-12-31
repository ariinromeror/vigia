import { describe, expect, it } from 'vitest';
import { realBundle, realTrust, REAL_DIGEST, REAL_OWNER_ID } from '../test-support/attestation-fixture.ts';
import { deliveryRef } from '../registry/delivery-ref.ts';
import { ALLOWED_TRIGGERS, assertSigner } from './signer-policy.ts';
import { verifyBundle, type SignedIdentity } from './verify-bundle.ts';

const digest = `sha256:${'a'.repeat(64)}`;
const want = { ref: deliveryRef('AriinRomeror/My-App', digest), ownerId: '208356562' };
const flow = (name: string, tag = 'refs/tags/delivery-v1.0.0', owner = 'ariinromeror') =>
  `https://github.com/${owner}/vigia/.github/workflows/${name}@${tag}`;
const GOOD: SignedIdentity = {
  signer: flow('program-delivery.yml'),
  issuer: 'https://token.actions.githubusercontent.com',
  runner: 'github-hosted',
  repository: 'https://github.com/ariinromeror/my-app',
  ref: 'refs/heads/main',
  ownerId: '208356562',
  trigger: 'push',
  subjects: [`sha256:${'b'.repeat(64)}`, digest],
};

describe('assertSigner', () => {
  it('a delivery signed by the Vigia workflow from main is accepted', () => {
    for (const trigger of ALLOWED_TRIGGERS) {
      expect(() => {
        assertSigner({ ...GOOD, trigger }, want);
      }).not.toThrow();
    }
    expect(ALLOWED_TRIGGERS).toEqual(['push', 'schedule', 'workflow_dispatch']);
  });

  it.each<[string, Partial<SignedIdentity>, string]>([
    ['another issuer', { issuer: 'https://accounts.google.com' }, 'ATTESTATION_INVALID'],
    ['the digest of another file', { subjects: [`sha256:${'b'.repeat(64)}`] }, 'ATTESTATION_WRONG_SUBJECT'],
    ['another owner number with the same name', { ownerId: '999' }, 'ATTESTATION_WRONG_OWNER'],
    ['another repository', { repository: 'https://github.com/ariinromeror/other' }, 'ATTESTATION_WRONG_REPOSITORY'],
    ['release.yml instead of program-delivery.yml', { signer: flow('release.yml') }, 'ATTESTATION_WRONG_WORKFLOW'],
    ['the workflow of a copy', { signer: flow('program-delivery.yml', 'refs/tags/delivery-v1.0.0', 'another-user') }, 'ATTESTATION_WRONG_WORKFLOW'],
    ['tag v1.0.0 instead of delivery-v1.0.0', { signer: flow('program-delivery.yml', 'refs/tags/v1.0.0') }, 'ATTESTATION_WRONG_WORKFLOW'],
    ['a branch instead of a tag', { signer: flow('program-delivery.yml', 'refs/heads/delivery-v1.0.0') }, 'ATTESTATION_WRONG_WORKFLOW'],
    ['refs/heads/dev', { ref: 'refs/heads/dev' }, 'ATTESTATION_WRONG_REF'],
    ['refs/pull/1/merge', { ref: 'refs/pull/1/merge' }, 'ATTESTATION_WRONG_REF'],
    ['a self-hosted machine', { runner: 'self-hosted' }, 'ATTESTATION_WRONG_RUNNER'],
    ['pull_request_target', { trigger: 'pull_request_target' }, 'ATTESTATION_WRONG_TRIGGER'],
    ['workflow_run', { trigger: 'workflow_run' }, 'ATTESTATION_WRONG_TRIGGER'],
  ])('%s is refused', (_name, patch, error) => {
    expect(() => {
      assertSigner({ ...GOOD, ...patch }, want);
    }).toThrow(error);
  });

  it('the real v2.0.1 attestation is refused as ATTESTATION_WRONG_WORKFLOW', () => {
    const real = { ref: deliveryRef('ariinromeror/vigia', REAL_DIGEST), ownerId: REAL_OWNER_ID };
    expect(() => {
      assertSigner(verifyBundle(realBundle(), realTrust()), real);
    }).toThrow('ATTESTATION_WRONG_WORKFLOW');
  });
});
