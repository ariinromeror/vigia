import { describe, expect, it } from 'vitest';
import {
  AlertRuleConfig,
  AppsSnapshot,
  AuditEvent,
  AuditKind,
  AuditResult,
  AUDIT_KIND_OF,
  BackupsOverviewSchema,
  CheckResult,
  HostStatus,
  LogLine,
  MaintenanceWindow,
  NoiseRuleView,
  NotifySettings,
  ProblemDetail,
  ProblemNote,
  ProblemOccurrence,
  ProblemSummary,
  PasskeyView,
  ProposalView,
  RepairView,
  Scoreboard,
  TimelineEvent,
  TrafficLight,
  VisitRecap,
  WebCheck,
  type AuditEntry,
} from '@vigia/shared';
import { allDemoOutputs } from './all-outputs.ts';
import { demoApps } from './apps.ts';

const NOW = Date.UTC(2026, 11, 14, 10, 7, 13);
const out = allDemoOutputs(NOW);

function parses(schema: { safeParse: (value: unknown) => { success: boolean } }, value: unknown) {
  return schema.safeParse(value).success;
}

/** AuditEntry is only a type in shared; its fields are checked one by one with the shared enums. */
function auditEntryIsValid(entry: AuditEntry): boolean {
  return (
    parses(AuditEvent, entry.event) &&
    parses(AuditKind, entry.kind) &&
    parses(AuditResult, entry.result) &&
    AUDIT_KIND_OF[entry.event] === entry.kind &&
    !Number.isNaN(Date.parse(entry.at))
  );
}

describe('every builder output parses with its shared schema', () => {
  it('the invented devices parse as passkey views', () => {
    expect(out.passkeys.every((item) => parses(PasskeyView, item))).toBe(true);
  });

  it('host status, traffic light, apps, checks and log line', () => {
    expect(parses(HostStatus, out.hostStatus)).toBe(true);
    for (const light of out.trafficLight) expect(parses(TrafficLight, light)).toBe(true);
    expect(parses(AppsSnapshot, out.apps)).toBe(true);
    for (const check of out.webChecks) expect(parses(WebCheck, check)).toBe(true);
    expect(parses(LogLine, out.logLine)).toBe(true);
    for (const uptime of out.uptimes) expect(parses(CheckResult, uptime.last)).toBe(true);
  });

  it('problems, details, events and notes', () => {
    for (const problem of out.problems) expect(parses(ProblemSummary, problem)).toBe(true);
    for (const detail of out.problemDetails) expect(parses(ProblemDetail, detail)).toBe(true);
    for (const event of out.problemEvents) expect(parses(ProblemOccurrence, event)).toBe(true);
    expect(parses(ProblemNote, out.problemNote)).toBe(true);
  });

  it('timeline, audit and the four backup stories', () => {
    for (const event of out.timeline) expect(parses(TimelineEvent, event)).toBe(true);
    for (const entry of out.audit) expect(auditEntryIsValid(entry)).toBe(true);
    for (const overview of out.backups) expect(parses(BackupsOverviewSchema, overview)).toBe(true);
  });

  it('the repairs pass their schemas, and the demo recap counts the one repaired in the gap', () => {
    expect(parses(Scoreboard, out.repairs.scoreboard)).toBe(true);
    for (const item of out.repairs.proposals) expect(parses(ProposalView, item)).toBe(true);
    for (const item of [...out.repairs.todo, ...out.repairs.history]) expect(parses(RepairView, item)).toBe(true);
    const from = Date.parse(out.visit.from);
    const to = Date.parse(out.visit.to);
    const inGap = out.repairs.history.filter((r) => r.state === 'repaired' && Date.parse(r.closedAt ?? '') >= from && Date.parse(r.closedAt ?? '') < to);
    expect(out.visit.repaired).toBe(inGap.length);
  });

  it('the away recap passes its schema and adds up with the timeline', () => {
    expect(parses(VisitRecap, out.visit)).toBe(true);
    const from = Date.parse(out.visit.from);
    const to = Date.parse(out.visit.to);
    const inGap = out.timeline.filter((e) => Date.parse(e.at) >= from && Date.parse(e.at) < to);
    const apps = new Map(demoApps(NOW).apps.map((a) => [a.name, a.card.kind]));
    const downs = inGap.filter((e) => e.kind === 'app-down' && apps.get(e.app ?? '') !== 'test');
    expect(out.visit.downs).toBe(downs.length);
    expect(out.visit.outages).toBe(inGap.filter((e) => e.kind === 'internet-outage').length);
    expect(out.visit.problems).toBe(inGap.filter((e) => e.kind === 'problem-new').length);
    expect(out.visit.backupsOk).toBe(out.backups[0]?.history.filter((h) => Date.parse(h.finishedAt) >= from && Date.parse(h.finishedAt) < to && h.status === 'ok').length);
  });

  it('the English versions pass the same schemas', () => {
    const en = out.english;
    expect(parses(AppsSnapshot, en.apps)).toBe(true);
    for (const problem of en.problems) expect(parses(ProblemSummary, problem)).toBe(true);
    for (const detail of en.problemDetails) expect(parses(ProblemDetail, detail)).toBe(true);
    expect(parses(ProblemNote, en.problemNote)).toBe(true);
    for (const event of en.timeline) expect(parses(TimelineEvent, event)).toBe(true);
    for (const entry of en.audit) expect(auditEntryIsValid(entry)).toBe(true);
    for (const rule of en.noiseRules) expect(parses(NoiseRuleView, rule)).toBe(true);
    for (const item of en.repairs.proposals) expect(parses(ProposalView, item)).toBe(true);
    for (const item of [...en.repairs.todo, ...en.repairs.history]) expect(parses(RepairView, item)).toBe(true);
  });

  it('alert rules, notifications and maintenance', () => {
    for (const rule of out.alertRules) expect(parses(AlertRuleConfig, rule)).toBe(true);
    expect(parses(NotifySettings, out.notify)).toBe(true);
    for (const window of out.maintenance) expect(parses(MaintenanceWindow, window)).toBe(true);
    for (const rule of out.noiseRules) expect(parses(NoiseRuleView, rule)).toBe(true);
  });

  it('the checks above are not empty, so the loops prove something', () => {
    expect(out.webChecks.length).toBeGreaterThan(0);
    expect(out.problems.length).toBeGreaterThan(0);
    expect(out.timeline.length).toBeGreaterThan(0);
    expect(out.audit.length).toBeGreaterThan(0);
    expect(out.backups).toHaveLength(4);
    expect(out.alertRules.length).toBeGreaterThan(0);
  });
});
