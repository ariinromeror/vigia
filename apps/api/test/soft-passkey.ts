import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';

// A pretend phone key for tests: no browser, only the bytes a real one would send.
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest();
const head = (major: number, n: number) =>
  n < 24
    ? Buffer.from([(major << 5) | n])
    : n < 256
      ? Buffer.from([(major << 5) | 24, n])
      : Buffer.from([(major << 5) | 25, n >> 8, n & 255]);
type Cbor = number | string | Uint8Array | Map<Cbor, Cbor>;
function cbor(v: Cbor): Buffer {
  if (typeof v === 'number') return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (typeof v === 'string') return Buffer.concat([head(3, Buffer.byteLength(v)), Buffer.from(v)]);
  if (v instanceof Map) return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])]);
  return Buffer.concat([head(2, v.length), v]);
}
const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64url');
const counterBytes = (n: number) => Buffer.from([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);

/** What a test may bend: each field breaks one thing the server must check. */
export interface SoftTweak {
  /** false = the person was not checked (no face, fingerprint or PIN). */
  verified?: boolean;
  origin?: string;
  rpId?: string;
  counter?: number;
  challenge?: string;
}

export interface SoftPasskey {
  /** The id the server will store for this key, once registered. */
  credentialId: string;
  register: (options: { challenge: string; user?: { id: string } }, tweak?: SoftTweak) => object;
  login: (options: { challenge: string }, tweak?: SoftTweak) => object;
}

export const SOFT_ORIGIN = 'https://panel.example.test';
export const SOFT_RP_ID = 'panel.example.test';

export function createSoftPasskey(): SoftPasskey {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = publicKey.export({ format: 'jwk' });
  const x = Buffer.from(jwk.x ?? '', 'base64url');
  const y = Buffer.from(jwk.y ?? '', 'base64url');
  const cose = cbor(new Map<Cbor, Cbor>([[1, 2], [3, -7], [-1, 1], [-2, x], [-3, y]]));
  const id = randomBytes(32);
  let counter = 0;
  let userHandle: string | undefined;

  const clientData = (type: string, challenge: string, tweak: SoftTweak) =>
    Buffer.from(JSON.stringify({ type, challenge: tweak.challenge ?? challenge, origin: tweak.origin ?? SOFT_ORIGIN, crossOrigin: false }));

  return {
    credentialId: b64(id),
    register(options, tweak = {}) {
      userHandle = options.user?.id;
      const flags = tweak.verified === false ? 0x41 : 0x45;
      const authData = Buffer.concat([
        sha(Buffer.from(tweak.rpId ?? SOFT_RP_ID)), Buffer.from([flags]), counterBytes(0),
        Buffer.alloc(16), Buffer.from([id.length >> 8, id.length & 255]), id, cose,
      ]);
      const attestation = cbor(new Map<Cbor, Cbor>([['fmt', 'none'], ['attStmt', new Map()], ['authData', authData]]));
      return {
        id: b64(id), rawId: b64(id), type: 'public-key', clientExtensionResults: {},
        response: {
          clientDataJSON: b64(clientData('webauthn.create', options.challenge, tweak)),
          attestationObject: b64(attestation),
          transports: ['internal'],
        },
      };
    },
    login(options, tweak = {}) {
      counter = tweak.counter ?? counter + 1;
      const flags = tweak.verified === false ? 0x01 : 0x05;
      const authData = Buffer.concat([sha(Buffer.from(tweak.rpId ?? SOFT_RP_ID)), Buffer.from([flags]), counterBytes(counter)]);
      const data = clientData('webauthn.get', options.challenge, tweak);
      const signature = sign('sha256', Buffer.concat([authData, sha(data)]), privateKey);
      return {
        id: b64(id), rawId: b64(id), type: 'public-key', clientExtensionResults: {},
        response: {
          clientDataJSON: b64(data),
          authenticatorData: b64(authData),
          signature: b64(signature),
          ...(userHandle ? { userHandle } : {}),
        },
      };
    },
  };
}
