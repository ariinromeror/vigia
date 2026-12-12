import { describe, expect, it } from 'vitest';
import { isKeyShapeValid } from './connection-schemas.ts';

describe('isKeyShapeValid', () => {
  it('accepts the right prefix per provider', () => {
    expect(isKeyShapeValid('groq', 'gsk_TESTONLY_not_a_real_key_1234')).toBe(true);
    expect(isKeyShapeValid('claude', 'sk-ant-TESTONLY_not_a_real_key')).toBe(true);
  });
  it('refuses another provider prefix, spaces and short keys', () => {
    expect(isKeyShapeValid('groq', 'sk-ant-TESTONLY_not_a_real_key')).toBe(false);
    expect(isKeyShapeValid('groq', 'gsk_TESTONLY not a real key 1')).toBe(false);
    expect(isKeyShapeValid('groq', 'gsk_short')).toBe(false);
  });
});
