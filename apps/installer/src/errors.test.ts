import { describe, expect, it } from 'vitest';
import { INSTALLER_ERRORS, InstallerError } from './errors.ts';

describe('InstallerError', () => {
  it('carries its name, its code and what the caller may know', () => {
    const error = new InstallerError('CODE_WRONG', { triesLeft: 3 });
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('InstallerError');
    expect(error.message).toBe('CODE_WRONG');
    expect(error.code).toBe('CODE_WRONG');
    expect(error.extra).toEqual({ triesLeft: 3 });
  });

  it('has no extra unless given', () => {
    expect(new InstallerError('NOT_READY').extra).toEqual({});
  });

  it('lists every code once', () => {
    expect(new Set(INSTALLER_ERRORS).size).toBe(INSTALLER_ERRORS.length);
  });
});
