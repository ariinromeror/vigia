import type {
  AlertRuleConfig,
  MaintenanceWindow,
  NotifySettings,
  ProblemDetail,
  ProblemNote,
  WebCheck,
} from '@vigia/shared';
import type { DemoConnection, DemoLang } from './data/ai.ts';

export interface DemoPushDevice {
  id: string;
  label: string;
  createdAt: string;
  lastOkAt: string | null;
  lastError: string | null;
}

/** Everything the demo can change, kept in memory and lost on reload. */
export interface DemoState {
  now: () => number;
  problems: ProblemDetail[];
  notes: Map<string, ProblemNote>;
  alertRules: AlertRuleConfig[];
  checks: WebCheck[];
  maintenance: MaintenanceWindow[];
  notify: NotifySettings;
  ai: { language: DemoLang; summary: boolean };
  connections: DemoConnection[];
  pushDevices: DemoPushDevice[];
}
