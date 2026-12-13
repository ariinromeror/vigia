import { resolveScenarios, SCENARIO_NAMES } from './scenarios/index.ts';
import { runScenario } from './runner.ts';

export interface CliDeps {
  fetchFn: (url: string) => Promise<Response>;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  out: (s: string) => void;
  err: (s: string) => void;
}

function option(args: string[], flag: string, fallback: string): string {
  const at = args.indexOf(flag);
  return at >= 0 ? (args[at + 1] ?? '') : fallback;
}

/** Runs the CLI and returns the exit code (0 ok, 2 bad usage). */
export async function runCli(args: string[], deps: CliDeps): Promise<number> {
  const name = args[0] ?? '';
  const scenarios = resolveScenarios(name);
  if (!scenarios) {
    deps.err(`SIM_SCENARIO_UNKNOWN: "${name}" is not a scenario. Use one of: ${SCENARIO_NAMES.join(', ')}\n`);
    return 2;
  }
  const target = option(args, '--target', 'http://sample-app:8080');
  const durationS = Number(option(args, '--duration', '60'));
  const rate = Number(option(args, '--rate', '5'));
  if (!(durationS > 0) || !(rate > 0)) {
    deps.err('SIM_ARGS_INVALID: --duration and --rate must be numbers above 0\n');
    return 2;
  }
  for (const scenario of scenarios) {
    const r = await runScenario({ path: scenario.path, target, durationS, rate, ...deps });
    deps.out(`${scenario.name}: sent=${String(r.sent)} ok=${String(r.ok)} failed=${String(r.failed)}\n`);
  }
  return 0;
}
