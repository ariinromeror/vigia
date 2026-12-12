import { afterEach, describe, expect, it, vi } from 'vitest';
import { tmpTree } from '../test/tmp-tree.ts';
import { readHostFacts } from './host-facts.ts';

const facts = {
  at: '2026-12-11T10:00:00.000Z',
  rebootRequired: true,
  updates: 4,
  securityUpdates: 2,
  tailscalePeers: [{ id: 'nodekey:abc', name: 'laptop' }],
};
const file = (text: string): string => `${tmpTree({ 'host-facts.json': text })}/host-facts.json`;
const T0 = new Date('2026-12-11T10:00:00Z');

afterEach(() => vi.restoreAllMocks());

describe('readHostFacts', () => {
  it('reads facts', async () => {
    expect(await readHostFacts(file(JSON.stringify(facts)), T0)).toEqual(facts);
  });

  it('missing file is null and logs once', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const path = `${tmpTree({})}/none.json`;
    expect(await readHostFacts(path, new Date(T0.getTime()))).toBeNull();
    expect(await readHostFacts(path, new Date(T0.getTime() + 61_000))).toBeNull();
    expect(await readHostFacts(path, new Date(T0.getTime() + 200_000))).toBeNull();
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0]?.[0])).toContain('GK_HOST_FACTS_UNAVAILABLE');
  });

  it('invalid json is null', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const path = file('not json');
    expect(await readHostFacts(path, T0)).toBeNull();
    expect(await readHostFacts(path, new Date(T0.getTime() + 70_000))).toBeNull();
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0]?.[0])).toContain('GK_HOST_FACTS_UNAVAILABLE');
  });

  it('facts that break the schema are null', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await readHostFacts(file(JSON.stringify({ ...facts, updates: -1 })), T0)).toBeNull();
  });

  it('caches for 60 s', async () => {
    const path = file(JSON.stringify(facts));
    await readHostFacts(path, T0);
    const cached = await readHostFacts(path, new Date(T0.getTime() + 59_000));
    expect(cached).toEqual(facts);
  });
});
