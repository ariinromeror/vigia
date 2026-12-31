import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProgramsConf } from './config/programs-conf.ts';
import { InstallerError } from './errors.ts';
import { runJob, type JobDeps } from './run-job.ts';
import { codeAt, enrolled, NOW, wrongCodeAt } from './test-support/code-fixture.ts';
import { readCodeState } from './code/code-state.ts';

const requestId = '3b241101-e2bb-4255-8caf-4136c566a962';
const delivery = `sha256:${'a'.repeat(64)}`;
const CONF: ProgramsConf = { ownerLogin: 'SomeOne', ownerId: '1', memoryTotalMb: 1800, memoryKeepFreeMb: 400, diskKeepFreeGb: 10 };
const GOOD_FACTS = { firewall: true, disk: true, freeGb: 82 };

function setup(overrides: Partial<JobDeps> = {}) {
  const fx = enrolled();
  const checkDelivery = vi.fn(() => Promise.resolve());
  const deps: JobDeps = {
    now: () => NOW,
    conf: () => CONF,
    facts: GOOD_FACTS,
    keyPath: fx.keyPath,
    statePath: fx.statePath,
    checkDelivery,
    ...overrides,
  };
  return { fx, deps, checkDelivery };
}

const bytes = (value: object) => Buffer.from(JSON.stringify(value));
const install = (code: string, patch: object = {}) =>
  bytes({ job: 'install', requestId, code, repository: 'someone/app', delivery, id: 'my-app', visibility: 'private', settings: { TOKEN: 'hunter2-secret' }, ...patch });
const refused = (error: string) => ({ ok: false, error });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('runJob', () => {
  it('checks the delivery of a good install and then says it is not ready', async () => {
    const { fx, deps, checkDelivery } = setup();
    await expect(runJob(install(codeAt(fx.secret, NOW)), deps)).resolves.toEqual(refused('NOT_READY'));
    expect(checkDelivery).toHaveBeenCalledExactlyOnceWith({ repository: 'someone/app', digest: delivery }, CONF);
  });

  it('refuses a bad request before reading anything else', async () => {
    const conf = vi.fn(() => CONF);
    const { deps } = setup({ conf });
    await expect(runJob(Buffer.from('nonsense'), deps)).resolves.toEqual(refused('REQUEST_NOT_JSON'));
    await expect(runJob(bytes({ job: 'exec', requestId }), deps)).resolves.toEqual(refused('REQUEST_INVALID'));
    expect(conf).not.toHaveBeenCalled();
  });

  it('close-public passes without firewall, disk or code', async () => {
    const conf = vi.fn((): ProgramsConf => {
      throw new InstallerError('CONF_INVALID');
    });
    const { deps } = setup({ conf, facts: { firewall: false, disk: false, freeGb: 0 }, keyPath: '/nonexistent' });
    await expect(runJob(bytes({ job: 'close-public', requestId }), deps)).resolves.toEqual(refused('NOT_READY'));
    expect(conf).not.toHaveBeenCalled();
  });

  it('a bad conf stops the job before the code is spent', async () => {
    const { fx, deps } = setup({
      conf: () => {
        throw new InstallerError('CONF_INVALID');
      },
    });
    await expect(runJob(install(codeAt(fx.secret, NOW)), deps)).resolves.toEqual(refused('CONF_INVALID'));
    expect(readCodeState(fx.statePath).lastStep).toBeNull();
  });

  it('a wrong code never reaches the registry', async () => {
    const { fx, deps, checkDelivery } = setup();
    const answer = await runJob(install(wrongCodeAt(fx.secret, NOW)), deps);
    expect(answer).toEqual({ ok: false, error: 'CODE_WRONG', triesLeft: 4 });
    expect(checkDelivery).not.toHaveBeenCalled();
  });

  it.each([
    ['without firewall rules the job stops', { ...GOOD_FACTS, firewall: false }, 'FIREWALL_RULES_MISSING'],
    ['without the disk the job stops', { ...GOOD_FACTS, disk: false }, 'PROGRAMS_DISK_MISSING'],
    ['with 10 GB free the job stops', { ...GOOD_FACTS, freeGb: 10 }, 'DISK_FULL'],
  ])('%s', async (_name, facts, error) => {
    const { fx, deps, checkDelivery } = setup({ facts });
    await expect(runJob(install(codeAt(fx.secret, NOW)), deps)).resolves.toEqual(refused(error));
    expect(checkDelivery).not.toHaveBeenCalled();
  });

  it('with 11 GB free the job goes on', async () => {
    const { fx, deps } = setup({ facts: { ...GOOD_FACTS, freeGb: 11 } });
    await expect(runJob(install(codeAt(fx.secret, NOW)), deps)).resolves.toEqual(refused('NOT_READY'));
  });

  it('another owner is refused', async () => {
    const { fx, deps, checkDelivery } = setup();
    const answer = await runJob(install(codeAt(fx.secret, NOW), { repository: 'someone-else/app' }), deps);
    expect(answer).toEqual(refused('OWNER_NOT_ALLOWED'));
    expect(checkDelivery).not.toHaveBeenCalled();
  });

  it('a delivery the check refuses is named', async () => {
    const { fx, deps } = setup({ checkDelivery: () => Promise.reject(new InstallerError('ATTESTATION_MISSING')) });
    await expect(runJob(install(codeAt(fx.secret, NOW)), deps)).resolves.toEqual(refused('ATTESTATION_MISSING'));
  });

  it('a job without a repository has no delivery to check yet', async () => {
    const { fx, deps, checkDelivery } = setup();
    const update = bytes({ job: 'update', requestId, code: codeAt(fx.secret, NOW), id: 'my-app', delivery });
    await expect(runJob(update, deps)).resolves.toEqual(refused('NOT_READY'));
    expect(checkDelivery).not.toHaveBeenCalled();
  });

  it('the answer never repeats the code or a setting', async () => {
    const { fx, deps } = setup({ checkDelivery: () => Promise.reject(new Error('boom hunter2-secret')) });
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const code = codeAt(fx.secret, NOW);
    const answer = await runJob(install(code), deps);
    expect(answer).toEqual(refused('UNEXPECTED'));
    expect(stderr.mock.calls).toEqual([['<3>INSTALLER_UNEXPECTED Error\n']]);
    const said = JSON.stringify([answer, stderr.mock.calls]);
    expect(said).not.toContain(code);
    expect(said).not.toContain('hunter2');
  });

  it('something thrown that is not an error is still just unexpected', async () => {
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the case under test
    const { fx, deps } = setup({ checkDelivery: () => Promise.reject('plain text') });
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    await expect(runJob(install(codeAt(fx.secret, NOW)), deps)).resolves.toEqual(refused('UNEXPECTED'));
  });
});
