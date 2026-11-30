export class UsernameError extends Error {
  override name = 'UsernameError';
}

const VALID = /^[a-z0-9_.-]{3,32}$/;

export function normalizeUsername(raw: string): string {
  const name = raw.trim().toLowerCase();
  if (!VALID.test(name)) {
    throw new UsernameError('username: must be 3 to 32 characters of a-z, 0-9, _ . -');
  }
  return name;
}
