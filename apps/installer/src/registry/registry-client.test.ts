import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeRegistry, sha, silentFetch, STORAGE } from '../test-support/fake-registry.ts';
import { createRegistryClient, RegistryNotFound } from './registry-client.ts';

const ref = { owner: 'someone', repo: 'app', digest: `sha256:${'a'.repeat(64)}` };
const tag = `manifests/sha256-${'a'.repeat(64)}`;

/** A registry that gives a token and answers everything else with `respond`. */
function answering(respond: (url: string) => Response): typeof fetch {
  return (input) => Promise.resolve((input as string).includes('/token?') ? Response.json({ token: 't' }) : respond(input as string));
}

function blobRegistry() {
  const registry = fakeRegistry(ref.digest, [{ bundle: { hello: 'world' } }]);
  const [digest = '', content = Buffer.alloc(0)] = [...registry.blobs][0] ?? [];
  return { ...registry, digest, content };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('registry client', () => {
  it('reads JSON and a blob that matches its digest', async () => {
    const { fetchFn, digest, content } = blobRegistry();
    const client = createRegistryClient(fetchFn);
    await expect(client.json(ref, tag)).resolves.toHaveProperty('manifests');
    await expect(client.blob(ref, digest)).resolves.toEqual(content);
  });

  it('asks for one token per repository', async () => {
    const { fetchFn, calls, digest } = blobRegistry();
    const client = createRegistryClient(fetchFn);
    await client.json(ref, tag);
    await client.blob(ref, digest);
    expect(calls.filter((c) => c.url.includes('/token?'))).toHaveLength(1);
  });

  it('a registry that never answers ends as REGISTRY_UNAVAILABLE', async () => {
    vi.useFakeTimers();
    const result = expect(createRegistryClient(silentFetch).json(ref, tag)).rejects.toThrow('REGISTRY_UNAVAILABLE');
    await vi.advanceTimersByTimeAsync(20_000);
    await result;
  });

  it('a blob that does not match its digest is refused', async () => {
    const client = createRegistryClient(answering(() => new Response('other content')));
    await expect(client.blob(ref, sha('expected content'))).rejects.toThrow('REGISTRY_UNAVAILABLE');
  });

  it('a two megabyte answer is cut', async () => {
    let cancelled = false;
    let sent = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += 1;
        controller.enqueue(new Uint8Array(65_536));
        if (sent === 32) controller.close();
      },
      cancel() {
        cancelled = true;
      },
    });
    const client = createRegistryClient(answering(() => new Response(body)));
    await expect(client.json(ref, tag)).rejects.toThrow('REGISTRY_UNAVAILABLE');
    expect(cancelled).toBe(true);
  });

  it('a redirect does not carry the token', async () => {
    const { fetchFn, calls, digest } = blobRegistry();
    await createRegistryClient(fetchFn).blob(ref, digest);
    const [first, second] = calls.filter((c) => !c.url.includes('/token?'));
    expect(first?.authorization).toBe('Bearer anonymous-token');
    expect(second?.url.startsWith(`${STORAGE}/`)).toBe(true);
    expect(second?.authorization).toBeUndefined();
  });

  it.each([
    'https://evil.example/blob',
    'http://pkg-containers.githubusercontent.com/blob',
    'https://pkg-containers.githubusercontent.com.evil.example/blob',
    'https://pkg-containers.githubusercontent.com:8443/blob',
  ])('no request goes to a host other than ghcr.io and its storage (%s)', async (location) => {
    const asked: string[] = [];
    const client = createRegistryClient(
      answering((url) => {
        asked.push(url);
        return new Response(null, { status: 307, headers: { location } });
      }),
    );
    await expect(client.blob(ref, sha('x'))).rejects.toThrow('REGISTRY_UNAVAILABLE');
    expect(asked).toEqual([`https://ghcr.io/v2/someone/app/blobs/${sha('x')}`]);
  });

  it('follows one redirect, never a chain', async () => {
    let asked = 0;
    const client = createRegistryClient(
      answering(() => {
        asked += 1;
        return new Response(null, { status: 307, headers: { location: `${STORAGE}/again` } });
      }),
    );
    await expect(client.blob(ref, sha('x'))).rejects.toThrow('REGISTRY_UNAVAILABLE');
    expect(asked).toBe(2);
  });

  it('tells a missing page apart from a broken registry', async () => {
    await expect(createRegistryClient(answering(() => new Response(null, { status: 404 }))).json(ref, tag)).rejects.toBeInstanceOf(RegistryNotFound);
    const broken = createRegistryClient(answering(() => new Response(null, { status: 500 })));
    await expect(broken.json(ref, tag)).rejects.not.toBeInstanceOf(RegistryNotFound);
    await expect(broken.json(ref, tag)).rejects.toThrow('REGISTRY_UNAVAILABLE');
  });

  it.each([
    ['no token', () => Promise.resolve(Response.json({}))],
    ['a token page that is not there', () => Promise.resolve(new Response(null, { status: 404 }))],
    ['a network failure', () => Promise.reject(new Error('down'))],
  ])('%s is REGISTRY_UNAVAILABLE, not a missing page', async (_name, fetchFn) => {
    const result = createRegistryClient(fetchFn).json(ref, tag);
    await expect(result).rejects.toThrow('REGISTRY_UNAVAILABLE');
    await expect(result).rejects.not.toBeInstanceOf(RegistryNotFound);
  });

  it('an answer that is not JSON is refused', async () => {
    await expect(createRegistryClient(answering(() => new Response('<html>'))).json(ref, tag)).rejects.toThrow('REGISTRY_UNAVAILABLE');
  });
});
