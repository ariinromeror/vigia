import { expect, it } from 'vitest';
import { fieldsOfRule, rulesOfSection } from './rule-sections.ts';

it('lists the rules of each section in order', () => {
  expect(rulesOfSection('server')).toEqual(['memory-high', 'disk-high', 'temp-high']);
  expect(rulesOfSection('system')).toEqual([
    'gatekeeper-silent',
    'panel-heavy',
    'expiry',
    'updates',
    'trends',
    'backup-failed',
    'backup-late',
    'restore-due',
  ]);
});

it('hides the silence field of rules that always notify', () => {
  expect(fieldsOfRule('panel-login')).toEqual([]);
  expect(fieldsOfRule('login-failed')).toEqual(['limit', 'windowMin', 'silenceMin']);
});
