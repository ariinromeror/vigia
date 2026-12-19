import { describe, expect, it } from 'vitest';
import { PasskeyError } from './passkey-errors.ts';
import { relyingParty } from './relying-party.ts';

const production = { domain: 'panel.example.test', port: 3000, nodeEnv: 'production' } as const;
const development = { ...production, nodeEnv: 'development' } as const;

describe('relyingParty', () => {
  it('takes the address the browser is on when it is the panel', () => {
    expect(relyingParty(production, 'https://panel.example.test')).toEqual({
      id: 'panel.example.test',
      origin: 'https://panel.example.test',
    });
  });

  it('in production rejects localhost', () => {
    expect(() => relyingParty(production, 'http://localhost:3000')).toThrow(PasskeyError);
  });

  it('in development accepts localhost, with its own id', () => {
    expect(relyingParty(development, 'http://localhost:3000')).toEqual({
      id: 'localhost',
      origin: 'http://localhost:3000',
    });
  });

  it('rejects another site and a missing origin with PASSKEY_REJECTED', () => {
    for (const origin of ['https://evil.example', undefined, '']) {
      expect(() => relyingParty(production, origin)).toThrow(expect.objectContaining({ code: 'PASSKEY_REJECTED', status: 401 }));
    }
  });
});
