import { describe, expect, it } from 'vitest';
import { domainDaysLeft } from './domain-expiry.ts';

const now = new Date('2026-12-12T00:00:00Z');
const answer = (body: unknown, ok = true) => (() => Promise.resolve({ ok, json: () => Promise.resolve(body) })) as unknown as typeof fetch;

describe('domainDaysLeft', () => {
  it('reads expiration event', async () => {
    const urls: string[] = [];
    const fetchFn = ((url: string) => {
      urls.push(url);
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          events: [
            { eventAction: 'registration', eventDate: '2020-01-01T00:00:00Z' },
            { eventAction: 'expiration', eventDate: '2027-01-11T12:00:00Z' },
          ],
        }),
      });
    }) as unknown as typeof fetch;
    expect(await domainDaysLeft('vigia.home.example.com', fetchFn, now)).toBe(30);
    expect(urls[0]).toBe('https://rdap.org/domain/example.com');
  });

  it('no answer is null', async () => {
    expect(await domainDaysLeft('example.com', answer({}, false), now)).toBeNull();
    expect(await domainDaysLeft('example.com', answer({ events: [] }), now)).toBeNull();
    const boom = (() => Promise.reject(new Error('net'))) as unknown as typeof fetch;
    expect(await domainDaysLeft('example.com', boom, now)).toBeNull();
  });
});
