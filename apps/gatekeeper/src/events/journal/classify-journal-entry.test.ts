import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FIXTURES } from '../../test/paths.ts';
import { classifyJournalEntry } from './classify-journal-entry.ts';
import { type JournalEntry, parseJournalLine } from './parse-journal-line.ts';

function fixture(name: string): JournalEntry[] {
  return readFileSync(`${FIXTURES}/journal/${name}.ndjson`, 'utf8')
    .split('\n')
    .filter((l) => l !== '')
    .map((l) => parseJournalLine(l) as JournalEntry);
}

const entry = (over: Partial<JournalEntry>): JournalEntry => ({
  cursor: 'c', realtimeUs: 1797028855273375, message: 'm', priority: 6, identifier: 'sshd-session',
  systemdUnit: null, unit: null, transport: 'syslog', messageId: null, ...over,
});

describe('classifyJournalEntry', () => {
  it('accepted login is ssh-login with user and ip', () => {
    const ev = classifyJournalEntry(fixture('ssh-accepted')[0] as JournalEntry);
    expect(ev).toMatchObject({ source: 'journal', kind: 'ssh-login', fields: { user: 'alice', ip: '100.64.0.1' }, at: '2026-12-11T22:40:55.273Z' });
  });

  it('invalid user is ssh-failed', () => {
    const [invalid, closed] = fixture('ssh-failed');
    expect(classifyJournalEntry(invalid as JournalEntry)).toMatchObject({ kind: 'ssh-failed', fields: { user: 'nadie', ip: '100.64.0.1' } });
    expect(classifyJournalEntry(closed as JournalEntry)).toMatchObject({ kind: 'ssh-failed', fields: { user: 'nadie', ip: '100.64.0.1' } });
  });

  it('failed password variants are ssh-failed', () => {
    const a = classifyJournalEntry(entry({ message: 'Failed password for invalid user bob from 100.64.0.2 port 1 ssh2' }));
    const b = classifyJournalEntry(entry({ message: 'Failed publickey for carol from 100.64.0.3 port 1 ssh2' }));
    expect(a).toMatchObject({ kind: 'ssh-failed', fields: { user: 'bob', ip: '100.64.0.2' } });
    expect(b).toMatchObject({ kind: 'ssh-failed', fields: { user: 'carol', ip: '100.64.0.3' } });
  });

  it('other sshd lines are null', () => {
    expect(classifyJournalEntry(entry({ message: 'Received disconnect from 100.64.0.1 port 1:11: disconnected' }))).toBeNull();
    expect(classifyJournalEntry(entry({ message: 'x', identifier: 'sshd', priority: 3 }))).toBeNull();
  });

  it('unit failed is service-failed with the unit', () => {
    const ev = classifyJournalEntry(fixture('unit-failed')[0] as JournalEntry);
    expect(ev).toMatchObject({ kind: 'service-failed', unit: 'vigia-fail-test.service' });
  });

  it('service-failed falls back to the systemd unit', () => {
    const ev = classifyJournalEntry(entry({ identifier: 'systemd', messageId: 'd9b373ed55a64feb8242e02dbe79a49c', systemdUnit: 'x.service' }));
    expect(ev).toMatchObject({ kind: 'service-failed', unit: 'x.service' });
  });

  it('oom text gives the killed process', () => {
    const ev = classifyJournalEntry(fixture('oom')[0] as JournalEntry);
    expect(ev).toMatchObject({ kind: 'oom-kill', fields: { process: 'node' } });
  });

  it('oom by MESSAGE_ID has no process', () => {
    const ev = classifyJournalEntry(fixture('oom')[1] as JournalEntry);
    expect(ev).toMatchObject({ kind: 'oom-kill' });
    expect(ev?.fields.process).toBeUndefined();
  });

  it('kernel disk errors are disk-error', () => {
    const ev = classifyJournalEntry(entry({ identifier: 'kernel', transport: 'kernel', priority: 3, message: 'blk_update_request: I/O error, dev sda' }));
    expect(ev).toMatchObject({ kind: 'disk-error', unit: 'kernel' });
  });

  it('chronyd is system-error with the identifier as unit', () => {
    const ev = classifyJournalEntry(fixture('chronyd')[0] as JournalEntry);
    expect(ev).toMatchObject({ kind: 'system-error', unit: 'chronyd', app: null });
  });

  it('low priority without a rule is null and a bad time is null', () => {
    expect(classifyJournalEntry(entry({ identifier: 'foo', priority: 5, message: 'note' }))).toBeNull();
    expect(classifyJournalEntry(entry({ identifier: 'foo', priority: 3, realtimeUs: 1e20 }))).toBeNull();
  });

  it('key comes from the cursor and the message is cut at 4096', () => {
    const ev = classifyJournalEntry(entry({ identifier: 'foo', priority: 3, message: 'x'.repeat(5000) }));
    expect(ev?.message).toHaveLength(4096);
    expect(ev?.key).toMatch(/^[0-9a-f]{64}$/);
  });
});
