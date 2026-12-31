import { describe, expect, it } from 'vitest';
import { derText } from './der-text.ts';

const der = (header: number[], text: string) => Buffer.concat([Buffer.from(header), Buffer.from(text)]);

describe('derText', () => {
  it.each([
    ['a short length', [0x0c, 4], 'main'],
    ['a length of one extra byte', [0x0c, 0x81, 200], 'x'.repeat(200)],
    ['a length of two extra bytes', [0x0c, 0x82, 1, 44], 'x'.repeat(300)],
  ])('reads %s', (_name, header, text) => {
    expect(derText(der(header, text))).toBe(text);
  });

  it.each([
    ['nothing', Buffer.alloc(0)],
    ['another type of value', der([0x04, 4], 'main')],
    ['more bytes than the length says', der([0x0c, 3], 'main')],
    ['fewer bytes than the length says', der([0x0c, 5], 'main')],
  ])('refuses %s', (_name, value) => {
    expect(() => derText(value)).toThrow('ATTESTATION_INVALID');
  });
});
