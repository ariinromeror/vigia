import type { Db } from '@vigia/db';

/** What the problems CLI commands need: the database, the server, a clock and where to write. */
export interface CliDeps {
  db: Db;
  serverId: string;
  now: () => number;
  print: (text: string) => void;
}

/** The name the audit log shows for what the CLI does. */
export const CLI_ACTOR = 'claude-cli';
