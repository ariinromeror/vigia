import { describe, expect, it } from 'vitest';
import { ActionRequestSchema, AppAction } from './actions.ts';

describe('action request', () => {
  it('accepts a known action with six digits', () => {
    expect(ActionRequestSchema.safeParse({ action: 'restart', code: '012345' }).success).toBe(true);
    for (const action of AppAction.options) {
      expect(ActionRequestSchema.safeParse({ action, code: '123456' }).success).toBe(true);
    }
  });

  it('rejects a code that is not exactly six digits', () => {
    for (const code of ['12345', '1234567', 'abcdef', '12 456', '']) {
      expect(ActionRequestSchema.safeParse({ action: 'stop', code }).success).toBe(false);
    }
  });

  it('rejects an unknown action or extra keys', () => {
    expect(ActionRequestSchema.safeParse({ action: 'delete', code: '123456' }).success).toBe(false);
    expect(ActionRequestSchema.safeParse({ action: 'stop', code: '123456', x: 1 }).success).toBe(false);
  });
});
