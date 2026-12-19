import type { PasskeyView } from '@vigia/shared';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** One invented phone that already signs in with its face, so the list is not empty on the first visit. */
export const demoPasskeys = (now: number): PasskeyView[] => [
  {
    id: '6f1d2c3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f',
    label: 'iPhone',
    createdAt: new Date(now - 12 * DAY_MS).toISOString(),
    lastUsedAt: new Date(now - 5 * HOUR_MS).toISOString(),
    current: false,
  },
];
