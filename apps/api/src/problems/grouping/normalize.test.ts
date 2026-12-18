import { expect, it } from 'vitest';
import { headline } from '@vigia/shared';
import type { RawEvent } from '@vigia/shared';
import { fingerprintOf, titleOf } from './fingerprint.ts';
import { normalizeMessage } from './normalize.ts';

function ev(message: string, over: Partial<RawEvent> = {}): RawEvent {
  return {
    key: 'a'.repeat(64),
    at: '2026-12-11T10:00:00.000Z',
    source: 'container',
    kind: 'app-error',
    app: 'web',
    unit: null,
    message,
    fields: {},
    ...over,
  };
}

it('ten errors that differ only in numbers give one fingerprint', () => {
  const prints = new Set<string>();
  for (let i = 0; i < 10; i++)
    prints.add(
      fingerprintOf(
        ev(`ERROR failed to fetch user ${String(i * 7 + 13)} after ${String(i * 100)} ms`),
      ),
    );
  expect(prints.size).toBe(1);
});

it('uuid, ip and iso time are masked', () => {
  const text =
    'conn 3f2504e0-4f89-41d3-9a0c-0305e82c3301 from 100.64.0.1:5432 at 2026-12-11T10:00:00.000Z';
  expect(normalizeMessage(text)).toBe('conn <uuid> from <ip> at <time>');
});

it('veth interface names are masked', () => {
  const a = normalizeMessage('Interface "veth891ac24" not found.');
  const b = normalizeMessage('Interface "vethab12cd9" not found.');
  expect(a).toBe(b);
  expect(a).toContain('<id>');
});

it('different messages give different fingerprints', () => {
  expect(fingerprintOf(ev('database connection refused'))).not.toBe(
    fingerprintOf(ev('disk is full')),
  );
});

it('ssh failed with different users is one fingerprint', () => {
  const a = ev('Failed password for bob from 100.64.0.1', {
    source: 'journal',
    kind: 'ssh-failed',
    fields: { user: 'bob' },
  });
  const b = ev('Invalid user eve from 100.64.0.9', {
    source: 'journal',
    kind: 'ssh-failed',
    fields: { user: 'eve' },
  });
  expect(fingerprintOf(a)).toBe(fingerprintOf(b));
});

it('python traceback uses its last line', () => {
  const msg =
    'Traceback (most recent call last):\n  File "x.py", line 3, in <module>\nValueError: bad value 42';
  expect(headline(msg)).toBe('ValueError: bad value 42');
  expect(titleOf(ev(msg))).toBe('ValueError: bad value 42');
  expect(fingerprintOf(ev(msg))).toBe(
    fingerprintOf(ev('Traceback (most recent call last):\n  x\nValueError: bad value 7')),
  );
});
