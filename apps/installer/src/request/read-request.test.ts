import { describe, expect, it } from 'vitest';
import { InstallerError } from '../errors.ts';
import { parseRequest } from './read-request.ts';

const requestId = '3b241101-e2bb-4255-8caf-4136c566a962';
const closePublic = JSON.stringify({ job: 'close-public', requestId });

function codeOf(bytes: Buffer): string {
  try {
    parseRequest(bytes);
  } catch (error) {
    return error instanceof InstallerError ? error.code : 'OTHER';
  }
  return 'ACCEPTED';
}

describe('parseRequest', () => {
  it('a request of 16385 bytes is refused before parsing', () => {
    expect(codeOf(Buffer.alloc(16_385, 'x'))).toBe('REQUEST_TOO_LARGE');
  });

  it('a request of 16384 bytes is still read', () => {
    expect(codeOf(Buffer.from(closePublic.padEnd(16_384, ' ')))).toBe('ACCEPTED');
  });

  it('names what is not JSON, including silence and bytes that are not text', () => {
    expect(codeOf(Buffer.alloc(0))).toBe('REQUEST_NOT_JSON');
    expect(codeOf(Buffer.from('{"job":'))).toBe('REQUEST_NOT_JSON');
    expect(codeOf(Buffer.from([0x22, 0xff, 0x22]))).toBe('REQUEST_NOT_JSON');
  });

  it('names JSON that is not a request', () => {
    for (const text of ['null', '[]', '"install"', '{}']) expect(codeOf(Buffer.from(text)), text).toBe('REQUEST_INVALID');
  });

  it('a repeated job counts as the last one, so it cannot borrow the way without a code', () => {
    const twice = `${closePublic.slice(0, -1)},"job":"remove","id":"my-app"}`;
    expect(parseRequest(Buffer.from(twice))).toEqual({ job: 'remove', requestId, id: 'my-app' });
  });

  it('nothing odd in the shape gets through', () => {
    const deep = `${closePublic.slice(0, -1)},"x":${'['.repeat(8000)}${']'.repeat(8000)}}`;
    for (const text of [deep, `${closePublic.slice(0, -1)},"__proto__":{"code":"123456"}}`]) expect(codeOf(Buffer.from(text))).toBe('REQUEST_INVALID');
    expect(codeOf(Buffer.from(closePublic + closePublic))).toBe('REQUEST_NOT_JSON');
  });

  it('returns the request', () => {
    expect(parseRequest(Buffer.from(closePublic))).toEqual({ job: 'close-public', requestId });
  });
});
