import { afterEach, describe, expect, it } from 'vitest';
import { runCli } from './commands.ts';
import type { CliDeps } from './commands.ts';
import { TEST_KEY, fakeServer, homeWithConfig } from './test-helpers.ts';
import type { FakeReply, SeenRequest } from './test-helpers.ts';

const ID = '6f1d1c3a-5b0e-4a57-9d3e-0a1b2c3d4e5f';
let close: (() => Promise<void>) | undefined;
afterEach(async () => {
  await close?.();
  close = undefined;
});

interface Run {
  code: number;
  out: string;
  err: string;
  seen: SeenRequest[];
}

async function run(argv: string[], reply: (r: SeenRequest) => FakeReply, stdin = ''): Promise<Run> {
  const server = await fakeServer(reply);
  close = server.close;
  const home = homeWithConfig(server.url);
  let out = '';
  let err = '';
  const deps: CliDeps = {
    home,
    readStdin: () => Promise.resolve(stdin),
    readClipboard: () => '',
    out: (s) => (out += s),
    err: (s) => (err += s),
  };
  const code = await runCli(argv, deps);
  return { code, out, err, seen: server.seen };
}

const ok = (body: unknown) => () => ({ status: 200, body });

describe('reading commands', () => {
  it('whoami asks the panel who the key is', async () => {
    const r = await run(['whoami'], ok({ prefix: 'vgr_A1b2' }));
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out)).toEqual({ prefix: 'vgr_A1b2' });
    expect(r.seen[0]?.url).toBe('/api/repairer/whoami');
  });

  it('queue lists the repairs waiting', async () => {
    const r = await run(['queue'], ok({ items: [] }));
    expect(r.seen[0]?.url).toBe('/api/repairer/queue');
    expect(JSON.parse(r.out)).toEqual({ items: [] });
  });

  it('report writes the text as it is, marks included', async () => {
    const text = '<<<VIGIA-DATA 1f3a>>>\nlinea\n<<<END VIGIA-DATA 1f3a>>>\n';
    const r = await run(['report', ID], ok({ text, truncated: false }));
    expect(r.out).toBe(text);
    expect(r.seen[0]?.url).toBe(`/api/repairer/problems/${ID}/report`);
  });

  it('week writes the text as it is', async () => {
    const r = await run(['week'], ok({ text: 'semana', truncated: false }));
    expect(r.out).toBe('semana');
    expect(r.seen[0]?.url).toBe('/api/repairer/week-report');
  });
});

describe('writing commands', () => {
  it('start takes the problem', async () => {
    const r = await run(['start', ID], ok({ id: 'r1', state: 'in-progress' }));
    expect(r.seen[0]).toMatchObject({ method: 'POST', url: `/api/repairer/problems/${ID}/start` });
  });

  it('note reads its text from the standard input', async () => {
    const r = await run(['note', ID], ok({ added: true }), 'paso 1\npaso 2');
    expect(JSON.parse(r.seen[0]?.body ?? '')).toEqual({ text: 'paso 1\npaso 2' });
    expect(r.seen[0]?.url).toBe(`/api/repairer/repairs/${ID}/notes`);
  });

  it('propose reads the reason from the standard input, never from the arguments', async () => {
    const r = await run(['propose', ID, 'restart', 'web'], ok({ id: 'p1' }), 'La app no contesta.');
    expect(JSON.parse(r.seen[0]?.body ?? '')).toEqual({ kind: 'restart', app: 'web', reason: 'La app no contesta.' });
    expect(r.seen[0]?.url).toBe(`/api/repairer/repairs/${ID}/proposals`);
  });

  it('propose backup has no app', async () => {
    const r = await run(['propose', ID, 'backup'], ok({ id: 'p1' }), 'Falta la copia.');
    expect(JSON.parse(r.seen[0]?.body ?? '')).toEqual({ kind: 'backup', reason: 'Falta la copia.' });
  });

  it('propose refuses a repair that is not in the closed list', async () => {
    const r = await run(['propose', ID, 'delete-everything'], ok({}), 'x');
    expect(r.code).toBe(2);
    expect(r.err).toContain('REPAIR_CLI_USAGE');
    expect(r.seen).toHaveLength(0);
  });

  it('propose without a reason on the standard input says so and sends nothing', async () => {
    const r = await run(['propose', ID, 'backup'], ok({}), '   ');
    expect(r.err).toContain('REPAIR_CLI_BAD_INPUT');
    expect(r.seen).toHaveLength(0);
  });

  it('applied sends the summary', async () => {
    const r = await run(['applied', ID], ok({ state: 'watching' }), 'Arreglado el puerto.');
    expect(JSON.parse(r.seen[0]?.body ?? '')).toEqual({ summary: 'Arreglado el puerto.' });
  });

  it('noise sends the rules from the standard input', async () => {
    const rules = { rules: [{ source: 'container', subject: 'web', pattern: '*timeout*', reason: 'Ruido' }] };
    const r = await run(['noise'], ok({ ids: ['n1'] }), JSON.stringify(rules));
    expect(JSON.parse(r.seen[0]?.body ?? '')).toEqual(rules);
  });

  it('noise with something that is not JSON sends nothing', async () => {
    const r = await run(['noise'], ok({}), 'no es json');
    expect(r.err).toContain('REPAIR_CLI_BAD_INPUT');
    expect(r.seen).toHaveLength(0);
  });
});

describe('what the person typed', () => {
  it('an id that is not an id never reaches the panel', async () => {
    const r = await run(['report', '../../etc/passwd'], ok({}));
    expect(r.code).toBe(2);
    expect(r.err).toContain('REPAIR_CLI_BAD_INPUT');
    expect(r.seen).toHaveLength(0);
  });

  it('an unknown command is a usage error', async () => {
    const r = await run(['explode'], ok({}));
    expect(r.code).toBe(2);
    expect(r.err).toContain('REPAIR_CLI_USAGE');
  });
});

describe('the key never leaves', () => {
  const commands: [string[], string][] = [
    [['whoami'], ''],
    [['queue'], ''],
    [['report', ID], ''],
    [['week'], ''],
    [['start', ID], ''],
    [['note', ID], 'texto'],
    [['propose', ID, 'backup'], 'motivo'],
    [['applied', ID], 'resumen'],
    [['noise'], '{"rules":[{"source":"container","subject":"a","pattern":"b","reason":"c"}]}'],
  ];

  for (const status of [200, 401, 403, 409, 500]) {
    it(`no command prints it, even when the panel answers ${String(status)} and echoes it`, async () => {
      for (const [argv, stdin] of commands) {
        const r = await run(argv, () => ({ status, body: { error: TEST_KEY, text: TEST_KEY, key: TEST_KEY } }), stdin);
        expect(r.out, `${argv.join(' ')} out`).not.toContain(TEST_KEY);
        expect(r.err, `${argv.join(' ')} err`).not.toContain(TEST_KEY);
        expect(r.out + r.err).not.toContain(TEST_KEY.slice(4));
        await close?.();
      }
    });
  }

  it('401 prints the words Claude must say', async () => {
    const r = await run(['whoami'], () => ({ status: 401, body: {} }));
    expect(r.code).toBe(1);
    expect(r.err).toContain('REPAIR_CLI_KEY_INVALID');
    expect(r.err).toContain('Ajustes → Llave del Reparador');
  });
});
