import { createHash } from 'node:crypto';

export const STORAGE = 'https://pkg-containers.githubusercontent.com';
export const PROVENANCE = 'https://slsa.dev/provenance/v1';
export const sha = (content: Buffer | string) => `sha256:${createHash('sha256').update(content).digest('hex')}`;

export interface Call {
  url: string;
  authorization: string | undefined;
}

/** ghcr.io as the installer sees it: token, attestation tag, manifests, and blobs behind a redirect. */
export function fakeRegistry(subject: string, attestations: { bundle: unknown; type?: string }[]) {
  const manifests = new Map<string, unknown>();
  const blobs = new Map<string, Buffer>();
  const entries = attestations.map(({ bundle, type = PROVENANCE }) => {
    const blob = Buffer.from(JSON.stringify(bundle));
    blobs.set(sha(blob), blob);
    const manifest = { layers: [{ digest: sha(blob) }] };
    const digest = sha(JSON.stringify(manifest));
    manifests.set(digest, manifest);
    return { digest, annotations: { 'dev.sigstore.bundle.predicateType': type } };
  });
  manifests.set(subject.replace(':', '-'), { manifests: entries });
  const calls: Call[] = [];

  const answer = (url: URL): Response => {
    const last = url.pathname.split('/').at(-1) ?? '';
    if (url.origin === STORAGE) {
      const blob = blobs.get(last);
      return new Response(blob && new Uint8Array(blob), { status: blob ? 200 : 404 });
    }
    if (url.pathname === '/token') return Response.json({ token: 'anonymous-token' });
    if (url.pathname.includes('/blobs/')) return new Response(null, { status: 307, headers: { location: `${STORAGE}/x/${last}?sig=1` } });
    return manifests.has(last) ? Response.json(manifests.get(last)) : new Response(null, { status: 404 });
  };

  const fetchFn: typeof fetch = (input, init) => {
    const url = new URL(input as string);
    calls.push({ url: url.href, authorization: new Headers(init?.headers).get('authorization') ?? undefined });
    return Promise.resolve(answer(url));
  };
  return { fetchFn, calls, blobs };
}

/** A server that accepts the connection and then says nothing. */
export const silentFetch: typeof fetch = (_input, init) =>
  new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => {
      reject(new Error('aborted'));
    });
  });
