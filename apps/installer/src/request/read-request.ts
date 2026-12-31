import { InstallerError } from '../errors.ts';
import { InstallerRequest, MAX_REQUEST_BYTES } from './request-schema.ts';

function parseJson(bytes: Buffer): unknown {
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new InstallerError('REQUEST_NOT_JSON');
  }
}

/** Size first, then JSON, then the closed schema. */
export function parseRequest(bytes: Buffer): InstallerRequest {
  if (bytes.length > MAX_REQUEST_BYTES) throw new InstallerError('REQUEST_TOO_LARGE');
  const result = InstallerRequest.safeParse(parseJson(bytes));
  if (!result.success) throw new InstallerError('REQUEST_INVALID');
  return result.data;
}
