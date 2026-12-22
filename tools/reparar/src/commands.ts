import { APP_REPAIR_KINDS, ProposeInput, RepairerAppliedBody, RepairerNoteBody, RepairerRulesBody } from '@vigia/shared';
import { createApi, hideKey } from './api.ts';
import type { Api } from './api.ts';
import { loadConfig } from './config.ts';
import { RepairCliError } from './errors.ts';
import { asId, stdinJson, stdinText } from './inputs.ts';
import { saveKey, setUrl } from './save-key.ts';

export interface CliDeps {
  home: string;
  readStdin: () => Promise<string>;
  readClipboard: () => string;
  out: (text: string) => void;
  err: (text: string) => void;
  fetchFn?: typeof fetch;
}

type Show = (value: unknown, asText?: boolean) => void;
type Handler = (api: Api, args: string[], deps: CliDeps, show: Show) => Promise<void>;

const P = '/api/repairer';

function proposalFrom(args: string[], reason: string): unknown {
  const [, kind, app] = args;
  if (kind === 'backup' || kind === 'free-space') return { kind, reason };
  if (APP_REPAIR_KINDS.some((k) => k === kind)) return { kind, app, reason };
  throw new RepairCliError('REPAIR_CLI_USAGE', 'propose needs <id> <restart|stop|start> <app> or <id> <backup|free-space>');
}

function parsed<T>(result: { success: true; data: T } | { success: false }, what: string): T {
  if (!result.success) throw new RepairCliError('REPAIR_CLI_BAD_INPUT', `${what} is not valid`);
  return result.data;
}

const handlers: Record<string, Handler> = {
  whoami: async (api, _a, _d, show) => { show(await api.get(`${P}/whoami`)); },
  queue: async (api, _a, _d, show) => { show(await api.get(`${P}/queue`)); },
  report: async (api, args, _d, show) => { show(await api.get(`${P}/problems/${asId(args[0], 'the problem')}/report`), true); },
  week: async (api, _a, _d, show) => { show(await api.get(`${P}/week-report`), true); },
  start: async (api, args, _d, show) => { show(await api.post(`${P}/problems/${asId(args[0], 'the problem')}/start`, {})); },
  note: async (api, args, deps, show) => {
    const id = asId(args[0], 'the repair');
    const body = parsed(RepairerNoteBody.safeParse({ text: await stdinText(deps.readStdin, 'the note') }), 'the note');
    show(await api.post(`${P}/repairs/${id}/notes`, body));
  },
  propose: async (api, args, deps, show) => {
    const id = asId(args[0], 'the repair');
    const body = parsed(ProposeInput.safeParse(proposalFrom(args, await stdinText(deps.readStdin, 'the reason'))), 'the proposal');
    show(await api.post(`${P}/repairs/${id}/proposals`, body));
  },
  applied: async (api, args, deps, show) => {
    const id = asId(args[0], 'the repair');
    const body = parsed(RepairerAppliedBody.safeParse({ summary: await stdinText(deps.readStdin, 'the summary') }), 'the summary');
    show(await api.post(`${P}/repairs/${id}/applied`, body));
  },
  noise: async (api, _a, deps, show) => {
    const body = parsed(RepairerRulesBody.safeParse(stdinJson(await stdinText(deps.readStdin, 'the rules'))), 'the rules');
    show(await api.post(`${P}/noise-rules`, body));
  },
};

/** Commands that set up the config file and talk to no one. */
function setupCommand(command: string, args: string[], deps: CliDeps): string | null {
  if (command === 'save-key') {
    if (args[0] !== '--from-clipboard') throw new RepairCliError('REPAIR_CLI_USAGE', 'use: save-key --from-clipboard');
    return JSON.stringify({ saved: true, prefix: saveKey(deps.home, deps.readClipboard) });
  }
  if (command === 'set-url') {
    if (args[0] === undefined) throw new RepairCliError('REPAIR_CLI_USAGE', 'use: set-url <https://…>');
    setUrl(deps.home, args[0]);
    return JSON.stringify({ saved: true });
  }
  return null;
}

/** Runs one command. Returns the exit code: 0 done, 1 failed, 2 wrong use. Never prints the key. */
export async function runCli(argv: string[], deps: CliDeps): Promise<number> {
  let key = '';
  const out = (text: string) => { deps.out(hideKey(text, key)); };
  const err = (text: string) => { deps.err(hideKey(text, key)); };
  try {
    const [command = '', ...args] = argv;
    const setup = setupCommand(command, args, deps);
    if (setup !== null) {
      out(`${setup}\n`);
      return 0;
    }
    const handler = handlers[command];
    if (!handler) throw new RepairCliError('REPAIR_CLI_USAGE', `unknown command "${command}": whoami, queue, report, week, start, note, propose, applied, noise, save-key, set-url`);
    const config = loadConfig(deps.home);
    key = config.key;
    const api = createApi({ url: config.url, key, ...(deps.fetchFn ? { fetchFn: deps.fetchFn } : {}) });
    await handler(api, args, deps, (value, asText) => {
      const text = (value as { text?: unknown } | null)?.text;
      out(asText === true && typeof text === 'string' ? text : `${JSON.stringify(value)}\n`);
    });
    return 0;
  } catch (error) {
    if (!(error instanceof RepairCliError)) throw error;
    err(`${error.toString()}\n`);
    return error.code === 'REPAIR_CLI_USAGE' || error.code === 'REPAIR_CLI_BAD_INPUT' ? 2 : 1;
  }
}


