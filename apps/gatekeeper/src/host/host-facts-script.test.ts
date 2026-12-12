import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HostFacts } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { tmpTree } from '../test/tmp-tree.ts';

const script = join(import.meta.dirname, '../../../../infra/host/facts/host-facts.sh');

const APT = `Inst libssl3 [1] (2 Debian-Security:stable-security [amd64])
Inst curl [1] (2 Debian:stable [amd64])
Conf curl (2 Debian:stable [amd64])
Inst openssh-server [1] (2 Debian-Security:stable-security [amd64])`;
const TAILSCALE = JSON.stringify({ Peer: { 'nodekey:aaa': { ID: 'n1', PublicKey: 'nodekey:aaa', HostName: 'laptop' } } });

function run(opts: { tailscale: string; reboot: boolean }): { raw: string; dir: string } {
  const dir = tmpTree({});
  const bin = tmpTree({});
  const fake = (name: string, body: string): void => {
    writeFileSync(join(bin, name), `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(join(bin, name), 0o755);
  };
  fake('apt-get', `cat <<'EOF'\n${APT}\nEOF`);
  fake('tailscale', opts.tailscale);
  const flag = join(dir, 'reboot-required');
  if (opts.reboot) writeFileSync(flag, '');
  const out = join(dir, 'run/host-facts.json');
  execFileSync('bash', [script], {
    env: { PATH: `${bin}:${process.env['PATH'] ?? ''}`, VIGIA_FACTS_OUT: out, VIGIA_REBOOT_FLAG: flag },
  });
  expect(existsSync(`${out}.tmp`)).toBe(false);
  return { raw: execFileSync('cat', [out], { encoding: 'utf8' }), dir };
}

describe('host-facts.sh', () => {
  it('writes facts that satisfy HostFacts', () => {
    const { raw } = run({ tailscale: `echo '${TAILSCALE}'`, reboot: true });
    const facts = HostFacts.parse(JSON.parse(raw));
    expect(facts).toMatchObject({ rebootRequired: true, updates: 3, securityUpdates: 2 });
    expect(facts.tailscalePeers).toEqual([{ id: 'nodekey:aaa', name: 'laptop' }]);
  });

  it('tailscale failing gives no peers and no reboot flag', () => {
    const { raw } = run({ tailscale: 'exit 1', reboot: false });
    const facts = HostFacts.parse(JSON.parse(raw));
    expect(facts.tailscalePeers).toEqual([]);
    expect(facts.rebootRequired).toBe(false);
  });
});
