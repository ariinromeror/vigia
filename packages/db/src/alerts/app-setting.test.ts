import { afterEach, describe, expect, it } from 'vitest';
import { deleteSetting, getSetting, setSetting } from './app-setting.ts';
import { closeCurrent, setup } from './test-fixture.ts';

afterEach(closeCurrent);

describe('app settings', () => {
  it('reads undefined when nothing is saved', async () => {
    const { d, serverId } = await setup();
    expect(await getSetting(d, serverId, 'tailscale.knownPeers')).toBeUndefined();
  });

  it('saves a value and overwrites it', async () => {
    const { d, serverId } = await setup();
    await setSetting(d, serverId, 'tailscale.knownPeers', ['a'], new Date());
    await setSetting(d, serverId, 'tailscale.knownPeers', ['a', 'b'], new Date());
    expect(await getSetting(d, serverId, 'tailscale.knownPeers')).toEqual(['a', 'b']);
  });

  it('deletes a setting and says whether it existed', async () => {
    const { d, serverId } = await setup();
    await setSetting(d, serverId, 'k', 1, new Date());
    expect(await deleteSetting(d, serverId, 'k')).toBe(true);
    expect(await getSetting(d, serverId, 'k')).toBeUndefined();
    expect(await deleteSetting(d, serverId, 'k')).toBe(false);
  });
});
