import { connect } from 'node:net';

const TARGETS = ['1.1.1.1', '9.9.9.9'] as const;
const PORT = 443;
const TIMEOUT_MS = 3000;

export type TcpConnect = (host: string, port: number, timeoutMs: number) => Promise<boolean>;

export function tcpConnect(host: string, port: number, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    const finish = (ok: boolean): void => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs, () => {
      finish(false);
    });
    socket.once('connect', () => {
      finish(true);
    });
    socket.once('error', () => {
      finish(false);
    });
  });
}

/** True when at least one public resolver accepts a TCP connection. */
export async function probeInternet(tryConnect: TcpConnect = tcpConnect): Promise<boolean> {
  const results = await Promise.all(TARGETS.map((host) => tryConnect(host, PORT, TIMEOUT_MS)));
  return results.some(Boolean);
}
