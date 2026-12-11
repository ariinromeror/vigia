import { describe, expect, it } from 'vitest';
import * as shared from './index.ts';
import { GetHostStatusBody, OpName } from './gatekeeper-ops.ts';

describe('OpName', () => {
  it('lists the seven closed operations', () => {
    expect(OpName.options).toEqual([
      'getHostStatus',
      'listApps',
      'getAppMetrics',
      'streamLogs',
      'restartApp',
      'stopApp',
      'startApp',
    ]);
  });

  it('rejects an unknown operation', () => {
    expect(OpName.safeParse('rm').success).toBe(false);
  });
});

describe('GetHostStatusBody', () => {
  it('accepts an empty object', () => {
    expect(GetHostStatusBody.safeParse({}).success).toBe(true);
  });

  it('rejects extra keys', () => {
    expect(GetHostStatusBody.safeParse({ a: 1 }).success).toBe(false);
  });
});

describe('shared index', () => {
  it('exports the host types and no signing code', () => {
    expect(shared.HostStatus).toBeDefined();
    expect(shared.OpName).toBeDefined();
    expect(shared.GetHostStatusBody).toBeDefined();
    expect(Object.keys(shared)).not.toContain('verifyRequest');
    expect(Object.keys(shared)).not.toContain('createNonceStore');
  });
});
