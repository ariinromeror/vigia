import { describe, expect, it } from 'vitest';
import * as shared from './index.ts';
import { AppActionBody, AppNameSchema, GetAppMetricsBody, GetHostStatusBody, ListAppsBody, OpName, StreamLogsBody } from './gatekeeper-ops.ts';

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

describe('app op bodies', () => {
  it('ListAppsBody takes an empty object only', () => {
    expect(ListAppsBody.safeParse({}).success).toBe(true);
    expect(ListAppsBody.safeParse({ a: 1 }).success).toBe(false);
  });

  it('AppNameSchema accepts container names and rejects path tricks', () => {
    for (const ok of ['a', 'vigia-api', 'My_app.1']) expect(AppNameSchema.safeParse(ok).success, ok).toBe(true);
    for (const bad of ['', '-x', '../etc', 'a/b', 'a b', 'a?b', 'x'.repeat(65)]) {
      expect(AppNameSchema.safeParse(bad).success, bad).toBe(false);
    }
  });

  it('GetAppMetricsBody and AppActionBody need a valid name and nothing else', () => {
    expect(GetAppMetricsBody.safeParse({ name: 'api' }).success).toBe(true);
    expect(AppActionBody.safeParse({ name: 'api' }).success).toBe(true);
    expect(AppActionBody.safeParse({ name: 'api', force: true }).success).toBe(false);
    expect(GetAppMetricsBody.safeParse({}).success).toBe(false);
  });

  it('StreamLogsBody defaults tail to 100 and limits it to 1..500', () => {
    expect(StreamLogsBody.parse({ name: 'api' })).toEqual({ name: 'api', tail: 100 });
    expect(StreamLogsBody.safeParse({ name: 'api', tail: 0 }).success).toBe(false);
    expect(StreamLogsBody.safeParse({ name: 'api', tail: 501 }).success).toBe(false);
    expect(StreamLogsBody.safeParse({ name: 'api', tail: 1.5 }).success).toBe(false);
    expect(StreamLogsBody.parse({ name: 'api', tail: 500 }).tail).toBe(500);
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
