import { demoAiSettings, demoConnections, demoExplanation } from './ai.ts';
import { demoAlertRules } from './alerts.ts';
import { demoAppLogLine, demoApps, demoUptime, demoWebChecks } from './apps.ts';
import { demoAudit } from './audit.ts';
import { demoBackups, type BackupsScenario } from './backups.ts';
import { HOST_RANGES, demoHostHistory, demoHostStatus, demoTrafficLight } from './host.ts';
import { DEMO_PROBLEM_IDS, demoProblemDetail, demoProblemEvents, demoProblemNote, demoProblems } from './problems.ts';
import { demoNoiseRules } from './noise-rules.ts';
import { demoPasskeys } from './passkeys.ts';
import { demoMaintenance, demoNotifySettings, demoPushDevices } from './settings.ts';
import {
  demoProposals,
  demoRepairHistory,
  demoScoreboard,
  demoToRepair,
  demoWaitingRepair,
} from './repairs.ts';
import { demoTimeline } from './timeline.ts';
import { demoVisit } from './visit.ts';

const STORIES: BackupsScenario[] = ['healthy', 'failed', 'local-only', 'empty'];

/** What changes with the language, in English. */
function englishOutputs(now: number) {
  const ids = [...DEMO_PROBLEM_IDS];
  return {
    apps: demoApps(now, 'en'),
    problems: demoProblems(now, 'en'),
    problemDetails: ids.map((id) => demoProblemDetail(id, now, 'en')),
    problemNote: demoProblemNote(ids[0] ?? '', now, 'en'),
    timeline: demoTimeline(now, 'en'),
    audit: demoAudit(now, 'en'),
    noiseRules: demoNoiseRules(now, 'en'),
    repairs: {
      proposals: demoProposals(now, 'en'),
      todo: [...demoToRepair(now, 'en'), demoWaitingRepair(now, 'en')],
      history: demoRepairHistory(now, 'en'),
    },
  };
}

/**
 * Everything the demo can ever answer, built once, for the tests that scan all of it
 * (schemas, addresses, forbidden words). Not used by the demo itself.
 */
export function allDemoOutputs(now: number) {
  const ids = [...DEMO_PROBLEM_IDS];
  return {
    hostStatus: demoHostStatus(now),
    hostHistories: HOST_RANGES.map((range) => demoHostHistory(range, now)),
    trafficLight: [demoTrafficLight(), demoTrafficLight(3)],
    apps: demoApps(now),
    webChecks: demoWebChecks(),
    uptimes: ['nube', 'tienda-demo'].map((name) => demoUptime(name, now)),
    logLine: demoAppLogLine(now),
    problems: demoProblems(now),
    problemDetails: ids.map((id) => demoProblemDetail(id, now)),
    problemEvents: ids.flatMap((id) => demoProblemEvents(id, now)),
    problemNote: demoProblemNote(ids[0] ?? '', now),
    explanations: ids.flatMap((id) => [demoExplanation(id, 'es'), demoExplanation(id, 'en')]),
    aiSettings: [demoAiSettings('es', now), demoAiSettings('en', now)],
    connections: demoConnections(now),
    timeline: demoTimeline(now),
    audit: demoAudit(now),
    backups: STORIES.map((story) => demoBackups(story, now)),
    alertRules: demoAlertRules(),
    notify: demoNotifySettings(),
    pushDevices: demoPushDevices(),
    maintenance: demoMaintenance(),
    noiseRules: demoNoiseRules(now),
    passkeys: demoPasskeys(now),
    visit: demoVisit(now),
    english: englishOutputs(now),
    repairs: {
      scoreboard: demoScoreboard(),
      proposals: demoProposals(now),
      todo: [...demoToRepair(now), demoWaitingRepair(now)],
      history: demoRepairHistory(now),
    },
  };
}
