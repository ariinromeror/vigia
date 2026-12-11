/** Gatekeeper out of reach or answering badly. The message never carries secrets or response bodies. */
export class GatekeeperUnavailableError extends Error {
  override name = 'GatekeeperUnavailableError';
  readonly code = 'GATEKEEPER_UNAVAILABLE';
}

/** The gatekeeper understood the call and refused it (400, 403 or 404). `code` is the one it sent. */
export class GatekeeperOpError extends Error {
  override name = 'GatekeeperOpError';
  readonly code: string;
  readonly status: number;

  constructor(code: string, status: number, message: string) {
    super(message);
    this.code = code;
    this.status = status;
  }
}
