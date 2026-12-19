import { describe, expect, it } from 'vitest';
import { mockApi } from '../test/fetch-mock.ts';
import { sendVisit } from './visit.ts';

describe('sendVisit', () => {
  it('returns null when there is no gap', async () => {
    mockApi({ 'POST /api/visit': () => ({ status: 200, body: { recap: null } }) });
    expect(await sendVisit()).toBeNull();
  });

  it('refuses a reply that is not a recap', async () => {
    mockApi({ 'POST /api/visit': () => ({ status: 200, body: { recap: { downs: -1 } } }) });
    await expect(sendVisit()).rejects.toThrow();
  });
});
