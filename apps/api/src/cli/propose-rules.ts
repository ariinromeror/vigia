import { writeAudit } from '@vigia/db';
import { NOISE_LIMITS, NoiseRuleInput } from '@vigia/shared';
import { z } from 'zod';
import { proposeRules } from '../noise/noise-store.ts';
import { CLI_ACTOR } from './cli-deps.ts';
import type { CliDeps } from './cli-deps.ts';
import { parseInput } from './parse-input.ts';

const ProposeInput = z.strictObject({ rules: z.array(NoiseRuleInput).min(1).max(NOISE_LIMITS.batch) });

/** Leaves the rules as `proposed` (nothing mutes until Arin approves them) and audits each one. Returns their ids. */
export async function runProposeRules(deps: CliDeps, input: unknown): Promise<string[]> {
  const { rules } = parseInput(ProposeInput, input);
  const now = new Date(deps.now());
  const ids = await proposeRules(deps.db, deps.serverId, rules, CLI_ACTOR, now);
  for (const [i, id] of ids.entries()) {
    await writeAudit(
      deps.db,
      deps.serverId,
      { actor: CLI_ACTOR, device: null, event: 'noise.proposed', target: id, detail: { app: rules[i]?.subject ?? '', rule: id }, result: 'ok' },
      now,
    );
  }
  return ids;
}
