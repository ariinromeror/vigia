import { connect } from 'node:tls';

export interface CertDaysOptions {
  host: string;
  port?: number;
  servername: string;
  now?: Date;
  timeoutMs?: number;
  log?: (message: string) => void;
}

/** Whole days until the certificate served by host:port expires; null if it cannot be read. */
export function certDaysLeft(opts: CertDaysOptions): Promise<number | null> {
  const { host, port = 443, servername, now = new Date(), timeoutMs = 10_000, log } = opts;
  return new Promise((resolve) => {
    let done = false;
    const finish = (value: number | null, failure?: string): void => {
      if (done) return;
      done = true;
      socket.destroy();
      if (failure) log?.(`worker: EXPIRY_CHECK_FAILED reading certificate (${failure})`);
      resolve(value);
    };
    const socket = connect({ host, port, servername, rejectUnauthorized: false, timeout: timeoutMs });
    socket.once('secureConnect', () => {
      const validTo = socket.getPeerCertificate().valid_to;
      const end = validTo ? new Date(validTo).getTime() : Number.NaN;
      if (Number.isNaN(end)) finish(null, 'no certificate date');
      else finish(Math.floor((end - now.getTime()) / 86_400_000));
    });
    socket.once('timeout', () => {
      finish(null, 'timeout');
    });
    socket.once('error', (error: Error) => {
      finish(null, error.name);
    });
  });
}
