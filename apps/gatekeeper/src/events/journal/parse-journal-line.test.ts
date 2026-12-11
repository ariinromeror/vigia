import { describe, expect, it } from 'vitest';
import { parseJournalLine } from './parse-journal-line.ts';

const base = { __CURSOR: 'c1', __REALTIME_TIMESTAMP: '1797028855273375', PRIORITY: '3', SYSLOG_IDENTIFIER: 'x' };

describe('parseJournalLine', () => {
  it('reads the fields of an entry', () => {
    const e = parseJournalLine(JSON.stringify({ ...base, MESSAGE: 'hi', _SYSTEMD_UNIT: 'a.service', UNIT: 'b.service', _TRANSPORT: 'kernel', MESSAGE_ID: 'abc' }));
    expect(e).toEqual({
      cursor: 'c1',
      realtimeUs: 1797028855273375,
      message: 'hi',
      priority: 3,
      identifier: 'x',
      systemdUnit: 'a.service',
      unit: 'b.service',
      transport: 'kernel',
      messageId: 'abc',
    });
  });

  it('MESSAGE as byte array is decoded as utf-8', () => {
    const bytes = [...Buffer.from('caída')];
    expect(parseJournalLine(JSON.stringify({ ...base, MESSAGE: bytes }))?.message).toBe('caída');
  });

  it('missing optional fields become null', () => {
    const e = parseJournalLine(JSON.stringify({ ...base, MESSAGE: 'm', PRIORITY: undefined }));
    expect(e).toMatchObject({ priority: null, unit: null, systemdUnit: null, transport: null, messageId: null });
  });

  it('empty unit strings become null', () => {
    expect(parseJournalLine(JSON.stringify({ ...base, MESSAGE: 'm', _SYSTEMD_UNIT: '' }))?.systemdUnit).toBeNull();
  });

  it('returns null for broken json, non objects and entries without cursor, time or message', () => {
    expect(parseJournalLine('{nope')).toBeNull();
    expect(parseJournalLine('[1]')).toBeNull();
    expect(parseJournalLine(JSON.stringify({ ...base, __CURSOR: undefined, MESSAGE: 'm' }))).toBeNull();
    expect(parseJournalLine(JSON.stringify({ ...base, __REALTIME_TIMESTAMP: 'abc', MESSAGE: 'm' }))).toBeNull();
    expect(parseJournalLine(JSON.stringify(base))).toBeNull();
  });
});
