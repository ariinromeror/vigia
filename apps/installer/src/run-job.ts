import { refusal, type Answer } from './answer.ts';
import { checkCode } from './code/check-code.ts';
import type { ProgramsConf } from './config/programs-conf.ts';
import { InstallerError } from './errors.ts';
import type { HostFacts } from './host/host-facts.ts';
import { parseRequest } from './request/read-request.ts';
import type { InstallerRequest } from './request/request-schema.ts';

export interface JobDeps {
  now: () => number;
  conf: () => ProgramsConf;
  facts: HostFacts;
  keyPath: string;
  statePath: string;
  checkDelivery: (r: { repository: string; digest: string }, conf: ProgramsConf) => Promise<void>;
}

function checkHost(facts: HostFacts, conf: ProgramsConf): void {
  if (!facts.firewall) throw new InstallerError('FIREWALL_RULES_MISSING');
  if (!facts.disk) throw new InstallerError('PROGRAMS_DISK_MISSING');
  if (facts.freeGb <= conf.diskKeepFreeGb) throw new InstallerError('DISK_FULL');
}

/** The design's rules, cheapest and safest first. Throws the first one that is broken. */
async function judge(request: InstallerRequest, deps: JobDeps): Promise<void> {
  // Closing what is public must always be easy: no code and no host facts.
  if (request.job === 'close-public') return;
  const conf = deps.conf();
  checkCode({ code: request.code, now: deps.now(), keyPath: deps.keyPath, statePath: deps.statePath });
  checkHost(deps.facts, conf);
  // Only install names a repository. The other jobs will take it from the installed program.
  if (request.job !== 'install') return;
  const [owner = ''] = request.repository.split('/');
  if (owner.toLowerCase() !== conf.ownerLogin.toLowerCase()) throw new InstallerError('OWNER_NOT_ALLOWED');
  await deps.checkDelivery({ repository: request.repository, digest: request.delivery }, conf);
}

export async function runJob(bytes: Buffer, deps: JobDeps): Promise<Answer> {
  try {
    await judge(parseRequest(bytes), deps);
    // No job does anything yet.
    throw new InstallerError('NOT_READY');
  } catch (error) {
    if (!(error instanceof InstallerError)) {
      // Only the kind of error: its message could repeat what was asked.
      process.stderr.write(`<3>INSTALLER_UNEXPECTED ${error instanceof Error ? error.name : typeof error}\n`);
    }
    return refusal(error);
  }
}
