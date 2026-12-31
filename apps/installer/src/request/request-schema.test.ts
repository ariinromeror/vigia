import { describe, expect, it } from 'vitest';
import { InstallerRequest, JOBS } from './request-schema.ts';

const requestId = '3b241101-e2bb-4255-8caf-4136c566a962';
const delivery = `sha256:${'a'.repeat(64)}`;
const base = { requestId, code: '123456' };

const VALID = {
  install: { ...base, job: 'install', repository: 'someone/app', delivery, id: 'my-app', visibility: 'private', settings: {} },
  update: { ...base, job: 'update', id: 'my-app', delivery },
  rollback: { ...base, job: 'rollback', id: 'my-app' },
  configure: { ...base, job: 'configure', id: 'my-app', nightlyReset: true },
  remove: { ...base, job: 'remove', id: 'my-app' },
  restore: { ...base, job: 'restore', id: 'my-app' },
  'close-public': { job: 'close-public', requestId },
} as const;

const accepts = (value: unknown) => InstallerRequest.safeParse(value).success;
const install = (patch: object) => ({ ...VALID.install, ...patch });

describe('InstallerRequest', () => {
  it('accepts each of the seven jobs', () => {
    expect(Object.keys(VALID)).toEqual([...JOBS]);
    for (const job of JOBS) expect(accepts(VALID[job]), job).toBe(true);
  });

  it('fills in the false defaults', () => {
    expect(InstallerRequest.parse(VALID.install)).toMatchObject({ externalDatabase: false });
    expect(InstallerRequest.parse(VALID.update)).toMatchObject({ databaseChangedOutside: false });
    expect(InstallerRequest.parse(VALID.rollback)).toMatchObject({ acceptDataLoss: false });
  });

  it('an unknown job is refused', () => {
    expect(accepts({ ...base, job: 'exec', id: 'my-app' })).toBe(false);
  });

  it('an extra field is refused in every job', () => {
    for (const job of JOBS) expect(accepts({ ...VALID[job], extra: 1 }), job).toBe(false);
  });

  it('an image, a command or a compose file has nowhere to go', () => {
    for (const job of JOBS) {
      for (const field of ['image', 'command', 'compose', 'volumes', 'privileged']) {
        expect(accepts({ ...VALID[job], [field]: 'x' }), `${job} ${field}`).toBe(false);
      }
    }
  });

  it('close-public needs no code and takes none', () => {
    expect(accepts(VALID['close-public'])).toBe(true);
    expect(accepts({ ...VALID['close-public'], code: '123456' })).toBe(false);
  });

  it('a missing code is left for the code check to count', () => {
    expect(accepts({ job: 'remove', requestId, id: 'my-app' })).toBe(true);
  });

  it('a code that is not 6 digits is refused', () => {
    for (const code of ['12345', '1234567', 'abcdef', 123456]) expect(accepts(install({ code })), String(code)).toBe(false);
  });

  it('a digest that is a tag is refused', () => {
    for (const bad of ['latest', 'v1.0.0', `sha256:${'A'.repeat(64)}`, `sha256:${'a'.repeat(63)}`, `${delivery}\n`]) {
      expect(accepts(install({ delivery: bad })), bad).toBe(false);
    }
  });

  it('a repository is only an owner and a name', () => {
    for (const bad of ['app', 'a/b/c', 'someone/..', 'someone/.', '../app', 'someone/app?x=1', 'ghcr.io/someone/app', 'some one/app']) {
      expect(accepts(install({ repository: bad })), bad).toBe(false);
    }
  });

  it('a program id is short, lowercase and plain', () => {
    for (const bad of ['a', 'My-app', '1app', 'app-', 'a_b', '../x', 'a'.repeat(33)]) expect(accepts(install({ id: bad })), bad).toBe(false);
    expect(accepts(install({ id: 'a'.repeat(32) }))).toBe(true);
  });

  it('a setting with a line break or a control character is refused', () => {
    for (const code of [0x00, 0x09, 0x0a, 0x0d, 0x1b, 0x7f, 0x85, 0x2028, 0x2029]) {
      const value = `a${String.fromCodePoint(code)}b`;
      expect(accepts(install({ settings: { NAME: value } })), code.toString(16)).toBe(false);
    }
    expect(accepts(install({ settings: { NAME: 'Peña & Co. = "ok" 👍' } }))).toBe(true);
  });

  it('settings are bounded in number, name and size', () => {
    const many = (count: number) => Object.fromEntries(Array.from({ length: count }, (_, i) => [`A${String(i)}`, 'x']));
    expect(accepts(install({ settings: many(40) }))).toBe(true);
    expect(accepts(install({ settings: many(41) }))).toBe(false);
    expect(accepts(install({ settings: { lower: 'x' } }))).toBe(false);
    expect(accepts(install({ settings: { [`A${'B'.repeat(64)}`]: 'x' } }))).toBe(false);
    expect(accepts(install({ settings: { NAME: 'x'.repeat(4096) } }))).toBe(true);
    expect(accepts(install({ settings: { NAME: 'x'.repeat(4097) } }))).toBe(false);
  });

  it('configure changes at least one thing', () => {
    const empty = { ...base, job: 'configure', id: 'my-app' };
    expect(accepts(empty)).toBe(false);
    expect(accepts({ ...empty, visibility: 'public' })).toBe(true);
    expect(accepts({ ...empty, settings: {} })).toBe(true);
    expect(accepts({ ...empty, nightlyReset: false })).toBe(true);
  });
});
