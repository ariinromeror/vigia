import { createHash } from 'node:crypto';
import { InstallerError } from '../errors.ts';
import type { DeliveryRef } from './delivery-ref.ts';

const REGISTRY = 'https://ghcr.io';
// Where ghcr.io redirects blob downloads. No other host is ever asked.
const STORAGE = 'https://pkg-containers.githubusercontent.com';
const TIMEOUT_MS = 20_000;
const MAX_BYTES = 1_048_576;
const ACCEPT = 'application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json';

export interface RegistryClient {
  json(ref: DeliveryRef, path: string): Promise<unknown>;
  blob(ref: DeliveryRef, digest: string): Promise<Buffer>;
}

/** The registry said the page does not exist. Anyone who does not care sees an unavailable registry. */
export class RegistryNotFound extends InstallerError {
  constructor() {
    super('REGISTRY_UNAVAILABLE');
  }
}

const unavailable = () => new InstallerError('REGISTRY_UNAVAILABLE');

async function readLimited(response: Response): Promise<Buffer> {
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw unavailable();
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

type Hop = { location: string } | { body: Buffer };

/** One request with its own time limit. Redirects are never followed by fetch itself. */
async function hop(fetchFn: typeof fetch, url: string, token: string | undefined): Promise<Hop> {
  const abort = new AbortController();
  const timer = setTimeout(() => {
    abort.abort();
  }, TIMEOUT_MS);
  try {
    const headers = { accept: ACCEPT, ...(token === undefined ? {} : { authorization: `Bearer ${token}` }) };
    const response = await fetchFn(url, { headers, redirect: 'manual', signal: abort.signal });
    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location !== null) return { location };
    if (response.status === 404) throw new RegistryNotFound();
    if (!response.ok) throw unavailable();
    return { body: await readLimited(response) };
  } catch (error) {
    throw error instanceof InstallerError ? error : unavailable();
  } finally {
    clearTimeout(timer);
  }
}

/** Follows at most one redirect, only to the storage of the registry and without the token. */
async function download(fetchFn: typeof fetch, url: string, token?: string): Promise<Buffer> {
  const first = await hop(fetchFn, url, token);
  if ('body' in first) return first.body;
  if (!first.location.startsWith(`${STORAGE}/`)) throw unavailable();
  const second = await hop(fetchFn, first.location, undefined);
  if ('body' in second) return second.body;
  throw unavailable();
}

function parseJson(bytes: Buffer): unknown {
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    throw unavailable();
  }
}

/** ghcr.io without an account. */
export function createRegistryClient(fetchFn: typeof fetch = fetch): RegistryClient {
  const tokens = new Map<string, string>();
  const tokenFor = async (name: string): Promise<string> => {
    const known = tokens.get(name);
    if (known !== undefined) return known;
    const url = `${REGISTRY}/token?scope=repository:${name}:pull`;
    // A missing token page is a broken registry, not a missing attestation.
    const body = await download(fetchFn, url).catch(() => {
      throw unavailable();
    });
    const { token } = (parseJson(body) ?? {}) as { token?: unknown };
    if (typeof token !== 'string') throw unavailable();
    tokens.set(name, token);
    return token;
  };
  const read = async (ref: DeliveryRef, path: string): Promise<Buffer> => {
    const name = `${ref.owner}/${ref.repo}`;
    return download(fetchFn, `${REGISTRY}/v2/${name}/${path}`, await tokenFor(name));
  };

  return {
    json: async (ref, path) => parseJson(await read(ref, path)),
    blob: async (ref, digest) => {
      const content = await read(ref, `blobs/${digest}`);
      if (`sha256:${createHash('sha256').update(content).digest('hex')}` !== digest) throw unavailable();
      return content;
    },
  };
}
