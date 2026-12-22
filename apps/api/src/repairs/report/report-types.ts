import type { RepairView } from '@vigia/shared';
import type { SnapshotLine } from '@vigia/db';

export interface ReportProblem {
  id: string;
  fingerprint: string;
  title: string;
  sample: string;
  source: string;
  kind: string;
  status: string;
  count: number;
  reopenCount: number;
  firstSeen: Date;
  lastSeen: Date;
}

export interface ReportEvent {
  at: Date;
  message: string;
  app: string | null;
}

/** Memory and disk of the host and the app in one minute. Bytes. */
export interface MinutePoint {
  label: 'first' | 'last';
  minute: Date;
  host: { cpu: number; mem: number; swap: number; disk: number; temp: number | null } | null;
  app: { cpu: number; mem: number } | null;
}

export interface ReportTimelineItem {
  at: Date;
  endedAt: Date | null;
  kind: string;
}

export interface ReportAuditItem {
  at: Date;
  event: string;
  result: string;
  detail: string;
}

export interface ReportData {
  problem: ReportProblem;
  app: string | null;
  events: ReportEvent[];
  neighbors: ReportEvent[];
  snapshot: { capturedAt: Date; lines: SnapshotLine[] } | null;
  minutes: MinutePoint[];
  timeline: ReportTimelineItem[];
  audit: ReportAuditItem[];
  card: { name: string | null; about: string | null; repo: string | null; manageable: boolean } | null;
  explanation: { simple: string; technical: string } | null;
  previous: RepairView[];
}
