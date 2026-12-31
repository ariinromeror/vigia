import { InstallerError } from '../errors.ts';

/** A DER UTF8String, as GitHub writes its certificate fields. Its length can take more than one byte. */
export function derText(value: Buffer): string {
  const [tag, first = 0] = value;
  const lengthBytes = first & 0x80 ? first & 0x7f : 0;
  const start = 2 + lengthBytes;
  const length = lengthBytes === 0 ? first : value.subarray(2, start).reduce((total, byte) => total * 256 + byte, 0);
  if (tag !== 0x0c || value.length !== start + length) throw new InstallerError('ATTESTATION_INVALID');
  return value.subarray(start).toString('utf8');
}
