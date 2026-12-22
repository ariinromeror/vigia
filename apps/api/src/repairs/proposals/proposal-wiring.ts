import type { Db } from '@vigia/db';
import { AppInfo } from '@vigia/shared';
import { z } from 'zod';
import type { CodeLock } from '../../actions/code-lock.ts';
import type { Config } from '../../config.ts';
import { GatekeeperUnavailableError } from '../../gatekeeper-client/index.ts';
import type { GatekeeperClient } from '../../gatekeeper-client/index.ts';
import type { ProposalDeps } from './proposal-deps.ts';

/** Puts together what proposing and approving need. Url and secret are read at call time, so the api boots without a gatekeeper. */
export function createProposalDeps(o: {
  db: Db;
  serverId: string;
  config: Config;
  clock: () => number;
  lock: CodeLock;
  gatekeeper: GatekeeperClient;
  log: ProposalDeps['log'];
}): ProposalDeps {
  const { config } = o;
  return {
    db: o.db,
    serverId: o.serverId,
    masterKey: config.masterKey,
    lock: o.lock,
    now: o.clock,
    log: o.log,
    pieces: {
      gatekeeper: () => {
        if (config.gatekeeperUrl === undefined || config.gatekeeperSecret === undefined) {
          throw new GatekeeperUnavailableError('gatekeeper is not configured (url or secret missing)');
        }
        return { url: config.gatekeeperUrl, secret: config.gatekeeperSecret };
      },
      // Asked live, so a proposal is compared with the apps as they are at this moment.
      listApps: async () => o.gatekeeper.call('listApps', {}, z.array(AppInfo)),
    },
  };
}
