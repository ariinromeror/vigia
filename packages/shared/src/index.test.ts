import { describe, expect, it } from 'vitest';
import { API_VERSION } from './index.ts';

describe('API_VERSION', () => {
  it('exports the API version', () => {
    expect(API_VERSION).toBe('v1');
  });
});
