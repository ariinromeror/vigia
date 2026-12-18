import type { EventKind, EventSource } from '../events.ts';

/** What a startup window or a noise rule looks at. */
export interface MatchableEvent {
  source: EventSource;
  kind: EventKind;
  app: string | null;
  unit: string | null;
  message: string;
}

export const NEVER_MUTE_KINDS = [
  'oom-kill',
  'disk-error',
  'service-failed',
  'ssh-failed',
  'ssh-login',
] as const satisfies readonly EventKind[];
/** Journal units for access (sshd, sudo, su, login) and disk (smartd). */
export const NEVER_MUTE_UNITS = ['sshd', 'sshd-session', 'sudo', 'su', 'login', 'smartd'] as const;
/** Backup containers. */
export const NEVER_MUTE_APP = /^vigia-backup(?:-|$)/;
/** Backups, memory and temperature. */
export const NEVER_MUTE_TEXT: readonly RegExp[] = [
  /vigia-backup/,
  /out of memory/i,
  /temperature|thermal|throttl/i,
];

/** False for what no startup window and no noise rule may ever hide (design §5). */
export function canBeMuted(event: MatchableEvent): boolean {
  if ((NEVER_MUTE_KINDS as readonly EventKind[]).includes(event.kind)) return false;
  const units: readonly string[] = NEVER_MUTE_UNITS;
  if (event.source === 'journal' && event.unit !== null && units.includes(event.unit)) return false;
  if (event.app !== null && NEVER_MUTE_APP.test(event.app)) return false;
  return !NEVER_MUTE_TEXT.some((pattern) => pattern.test(event.message));
}
