import { appSettings, getRuleConfig, raiseAlert } from '@vigia/db';
import type { Db } from '@vigia/db';
import { ScheduledJobError } from '../errors.ts';
import { certDaysLeft } from './cert-expiry.ts';
import { domainDaysLeft } from './domain-expiry.ts';

export interface ExpiryCheckOptions {
  db: Db;
  serverId: string;
  now: Date;
  domain: string;
  fetchFn: typeof fetch;
  log: (message: string) => void;
  /** Replaceable in tests; defaults to reading the certificate served by Caddy. */
  certDays?: (target: { host: string; servername: string }) => Promise<number | null>;
}

/** Reads cert and domain days left, saves them, and raises 'expiry' when under the limits. Never throws. */
export async function runExpiryCheck(o: ExpiryCheckOptions): Promise<void> {
  try {
    // Caddy uses the server network: the worker reaches it by the panel domain, not by a name in vigia_net.
    const read = o.certDays ?? ((target) => certDaysLeft({ ...target, now: o.now, log: o.log }));
    const cert = await read({ host: o.domain, servername: o.domain });
    const domain = await domainDaysLeft(o.domain, o.fetchFn, o.now);
    const value = { at: o.now.toISOString(), certDaysLeft: cert, domainDaysLeft: domain };
    await o.db
      .insert(appSettings)
      .values({ serverId: o.serverId, key: 'expiry', value, updatedAt: o.now })
      .onConflictDoUpdate({ target: [appSettings.serverId, appSettings.key], set: { value, updatedAt: o.now } });
    const { params } = await getRuleConfig(o.db, o.serverId, 'expiry');
    const due: [string, number | null, number | undefined][] = [
      ['cert', cert, params.certDays],
      ['domain', domain, params.domainDays],
    ];
    for (const [what, days, limit] of due) {
      if (days === null || limit === undefined || days >= limit) continue;
      await raiseAlert(o.db, o.serverId, { rule: 'expiry', subject: what, app: null, vars: { what, days }, url: '/' }, o.now);
    }
  } catch (error) {
    const cause = new ScheduledJobError('EXPIRY_CHECK_FAILED', 'expiry: check failed', { cause: error });
    o.log(`worker: ${cause.code} (${error instanceof Error ? error.name : 'error'})`);
  }
}
