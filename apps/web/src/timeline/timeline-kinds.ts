import type { TimelineKind } from '@vigia/shared';
import type { Tone } from '../apps/build-app-rows.ts';
import type { IconName } from '../icons/icon.tsx';

export const DEFAULT_DAYS = 7;
export const RANGE_DAYS = [7, 30, 365] as const;
export type RangeDays = (typeof RANGE_DAYS)[number];

/** Icon, tone and the i18n word (timeline.kind.*) of each kind of event. */
export const KIND_INFO: Record<TimelineKind, { icon: IconName; tone: Tone; word: string }> = {
  'app-down': { icon: 'bad', tone: 'bad', word: 'down' },
  'problem-new': { icon: 'warn', tone: 'warn', word: 'problem' },
  'problem-reopened': { icon: 'warn', tone: 'warn', word: 'problem' },
  'internet-outage': { icon: 'wifi-off', tone: 'info', word: 'internet' },
  'ssh-login': { icon: 'key', tone: 'info', word: 'ssh' },
  action: { icon: 'check', tone: 'ok', word: 'action' },
  maintenance: { icon: 'wrench', tone: 'info', word: 'maintenance' },
};

/** What the Tipo select offers: one entry may cover several kinds. */
export const KIND_GROUPS: readonly { id: string; kinds: TimelineKind[] }[] = [
  { id: 'down', kinds: ['app-down'] },
  { id: 'problem', kinds: ['problem-new', 'problem-reopened'] },
  { id: 'internet', kinds: ['internet-outage'] },
  { id: 'ssh', kinds: ['ssh-login'] },
  { id: 'action', kinds: ['action'] },
  { id: 'maintenance', kinds: ['maintenance'] },
];

/** Kinds that last a while: an open one is still going on. */
export const PERIOD_KINDS: readonly TimelineKind[] = ['app-down', 'internet-outage', 'maintenance'];

export function groupOf(kinds: TimelineKind[]) {
  return KIND_GROUPS.find((g) => g.kinds.join() === kinds.join());
}
