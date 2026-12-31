import { InstallerError, type InstallerErrorCode } from '../errors.ts';
import type { DeliveryRef } from '../registry/delivery-ref.ts';
import type { SignedIdentity } from './verify-bundle.ts';

// Constants on purpose: no file and no variable on the server can widen them.
export const DELIVERY_SIGNER = /^https:\/\/github\.com\/ariinromeror\/vigia\/\.github\/workflows\/program-delivery\.yml@refs\/tags\/delivery-v\d+\.\d+\.\d+$/;
// Not pull_request_target: it runs on main and would sign what a stranger sent.
export const ALLOWED_TRIGGERS = ['push', 'schedule', 'workflow_dispatch'] as const;
const ISSUER = 'https://token.actions.githubusercontent.com';

/** Design rules 1 to 3: throws the first one the signature does not meet. */
export function assertSigner(id: SignedIdentity, want: { ref: DeliveryRef; ownerId: string }): void {
  const repository = `https://github.com/${want.ref.owner}/${want.ref.repo}`;
  const rules: [boolean, InstallerErrorCode][] = [
    [id.issuer === ISSUER, 'ATTESTATION_INVALID'],
    [id.subjects.includes(want.ref.digest), 'ATTESTATION_WRONG_SUBJECT'],
    [id.ownerId === want.ownerId, 'ATTESTATION_WRONG_OWNER'],
    [id.repository.toLowerCase() === repository.toLowerCase(), 'ATTESTATION_WRONG_REPOSITORY'],
    [DELIVERY_SIGNER.test(id.signer), 'ATTESTATION_WRONG_WORKFLOW'],
    [id.ref === 'refs/heads/main', 'ATTESTATION_WRONG_REF'],
    [id.runner === 'github-hosted', 'ATTESTATION_WRONG_RUNNER'],
    [(ALLOWED_TRIGGERS as readonly string[]).includes(id.trigger), 'ATTESTATION_WRONG_TRIGGER'],
  ];
  const broken = rules.find(([met]) => !met);
  if (broken) throw new InstallerError(broken[1]);
}
