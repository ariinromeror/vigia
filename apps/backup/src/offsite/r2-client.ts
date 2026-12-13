import { AwsClient } from 'aws4fetch';
import type { R2Config } from '../config.ts';
import { BackupError } from '../errors.ts';

export type FetchFn = (input: Request | string | URL, init?: RequestInit) => Promise<Response>;
export interface R2Client {
  putObject(key: string, body: Buffer): Promise<void>;
  /** Newest object whose key starts with prefix (keys carry the date, so the largest key wins). */
  getLatestObject(prefix: string): Promise<{ key: string; body: Buffer }>;
}

export function createR2Client(cfg: R2Config, fetchFn: FetchFn = fetch): R2Client {
  const aws = new AwsClient({
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    service: 's3',
    region: 'auto',
  });
  const base = `${cfg.endpoint.replace(/\/$/, '')}/${cfg.bucket}`;
  const send = async (url: string, init: RequestInit): Promise<Response> => fetchFn(await aws.sign(url, init));

  return {
    async putObject(key, body) {
      try {
        const res = await send(`${base}/${key}`, { method: 'PUT', body: Uint8Array.from(body) });
        if (!res.ok) throw new Error(`status ${String(res.status)}`);
      } catch (err) {
        throw new BackupError('BACKUP_UPLOAD_FAILED', `r2 upload of ${key} failed: ${String(err)}`, { cause: err });
      }
    },

    async getLatestObject(prefix) {
      try {
        const list = await send(`${base}?list-type=2&prefix=${encodeURIComponent(prefix)}`, { method: 'GET' });
        if (!list.ok) throw new Error(`list status ${String(list.status)}`);
        const keys = [...(await list.text()).matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1] ?? '');
        const key = keys.sort().at(-1);
        if (!key) throw new Error('no objects in the bucket');
        const res = await send(`${base}/${key}`, { method: 'GET' });
        if (!res.ok) throw new Error(`get status ${String(res.status)}`);
        return { key, body: Buffer.from(await res.arrayBuffer()) };
      } catch (err) {
        throw new BackupError('RESTORE_DOWNLOAD_FAILED', `r2 download failed: ${String(err)}`, { cause: err });
      }
    },
  };
}
