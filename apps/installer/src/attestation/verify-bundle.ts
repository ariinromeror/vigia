import { bundleFromJSON } from '@sigstore/bundle';
import { toSignedEntity, Verifier, type TrustMaterial } from '@sigstore/verify';
import { z } from 'zod';
import { InstallerError } from '../errors.ts';
import { derText } from './der-text.ts';
import { PROVENANCE_TYPE } from './fetch-bundles.ts';

export interface SignedIdentity {
  signer: string;
  issuer: string;
  runner: string;
  repository: string;
  ref: string;
  ownerId: string;
  trigger: string;
  subjects: string[];
}

// GitHub's extensions in the signing certificate: 1.3.6.1.4.1.57264.1.<n>
const FULCIO = '1.3.6.1.4.1.57264.1';

const Statement = z.object({
  predicateType: z.literal(PROVENANCE_TYPE),
  subject: z.array(z.object({ digest: z.object({ sha256: z.string().optional() }) })),
});

const invalid = () => new InstallerError('ATTESTATION_INVALID');

function check(json: unknown, trust: TrustMaterial): SignedIdentity {
  const bundle = bundleFromJSON(json);
  // Throws unless certificate, transparency log and signature all hold against the trust roots.
  const { identity } = new Verifier(trust).verify(toSignedEntity(bundle));
  if (bundle.content.$case !== 'dsseEnvelope' || !identity?.subjectAlternativeName) throw invalid();
  const extensions = new Map((identity.oids ?? []).map(({ oid, value }) => [oid?.id.join('.') ?? '', value]));
  const field = (n: number) => {
    const value = extensions.get(`${FULCIO}.${String(n)}`);
    if (!value) throw invalid();
    return derText(value);
  };
  // The payload is what was signed, so these subjects are the signer's word.
  const statement = Statement.parse(JSON.parse(bundle.content.dsseEnvelope.payload.toString('utf8')));
  return {
    signer: identity.subjectAlternativeName,
    issuer: field(8),
    runner: field(11),
    repository: field(12),
    ref: field(14),
    ownerId: field(17),
    trigger: field(20),
    subjects: statement.subject.map((subject) => `sha256:${subject.digest.sha256 ?? ''}`),
  };
}

/** The cryptography only: says who signed what. Whether that signer is welcome is the policy's job. */
export function verifyBundle(json: unknown, trust: TrustMaterial): SignedIdentity {
  try {
    return check(json, trust);
  } catch {
    throw invalid();
  }
}
