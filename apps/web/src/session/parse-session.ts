import { SessionInfo } from '@vigia/shared';

export class InvalidSessionResponseError extends Error {
  constructor() {
    super('InvalidSessionResponseError: the server sent a session in an unexpected shape');
    this.name = 'InvalidSessionResponseError';
  }
}

export function parseSession(body: unknown): SessionInfo {
  const parsed = SessionInfo.safeParse(body);
  if (!parsed.success) throw new InvalidSessionResponseError();
  return parsed.data;
}
