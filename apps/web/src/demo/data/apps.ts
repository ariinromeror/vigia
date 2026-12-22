import { DEFAULT_APP_CARD, type AppInfo, type AppsSnapshot, type CheckResult, type LogLine, type WebCheck } from '@vigia/shared';
import type { DemoLang } from './lang.ts';
import { DEMO_TEXTS } from './texts.ts';
import { DAY_MS, daysAgo, isoAt } from './time.ts';

export const DEMO_CHECK_ID = '11111111-1111-4111-8111-111111111111';
const RENDER_NAME = 'tienda-demo';

export interface DemoUptimeDay {
  date: string;
  status: 'up' | 'down' | 'none';
  downMinutes: number;
}

export interface DemoUptime {
  pct24h: number;
  pct7d: number;
  pct30d: number;
  days: DemoUptimeDay[];
  last: CheckResult;
}

const app = (now: number, name: string, image: string, state: AppInfo['state'], extra: Partial<AppInfo> = {}): AppInfo => ({
  name,
  image,
  state,
  health: 'none',
  manageable: false,
  restartCount: 0,
  startedAt: daysAgo(now, 3),
  cpuPct: 2,
  memBytes: 88 * 1024 ** 2,
  card: DEFAULT_APP_CARD,
  ...extra,
});

const card = (group: string, extra: Partial<AppInfo['card']> = {}): AppInfo['card'] => ({
  ...DEFAULT_APP_CARD,
  group,
  ...extra,
});

const NUBE_ABOUT = {
  aboutEs: 'Guarda las fotos y los documentos de casa.',
  aboutEn: 'Keeps the photos and documents of the house.',
};
const BLOG_ABOUT = {
  aboutEs: 'El blog de recetas de la familia.',
  aboutEn: 'The family recipe blog.',
};

/** The containers of the demo server: generic names, one of each state worth showing. */
export function demoApps(now: number, lang: DemoLang = 'es'): AppsSnapshot {
  const { groups } = DEMO_TEXTS[lang];
  return {
    at: isoAt(now),
    apps: [
      app(now, 'caddy', 'caddy:2.8-alpine', 'running', { card: card(groups.network) }),
      app(now, 'nube', 'nextcloud:29-apache', 'restarting', { restartCount: 4, card: card(groups.home, NUBE_ABOUT) }),
      app(now, 'blog', 'ghost:5-alpine', 'running', { manageable: true, card: card(groups.home, BLOG_ABOUT) }),
      app(now, 'copias', 'restic/restic:0.17.3', 'exited', { cpuPct: null, memBytes: null }),
      app(now, 'sample-app', 'sample-app:1.0', 'running', {
        manageable: true,
        card: card('Vigía', { kind: 'test' }),
      }),
    ],
  };
}

/** The one web the demo watches: a site on Render that sleeps when nobody visits it. */
export const demoWebChecks = (): WebCheck[] => [
  {
    id: DEMO_CHECK_ID,
    name: RENDER_NAME,
    url: 'https://tienda-demo.onrender.com',
    kind: 'render',
    appName: RENDER_NAME,
    intervalS: 3600,
    timeoutS: 90,
    enabled: true,
  },
];

/** 30 days ending today: the Render site slept in the last check, a container is up. */
export function demoUptime(appName: string, now: number): DemoUptime {
  const days = Array.from({ length: 30 }, (_, index) => ({
    date: isoAt(now - (29 - index) * DAY_MS).slice(0, 10),
    status: index === 12 ? ('down' as const) : index < 5 ? ('none' as const) : ('up' as const),
    downMinutes: index === 12 ? 45 : 0,
  }));
  const status = appName === RENDER_NAME ? 'asleep' : 'up';
  const last = {
    checkId: DEMO_CHECK_ID,
    at: isoAt(now),
    status,
    httpCode: 200,
    durationMs: 38_000,
    errorCode: null,
  } satisfies CheckResult;
  return { pct24h: 100, pct7d: 99.4, pct30d: 98.1, days, last };
}

export const demoAppLogLine = (now: number): LogLine => ({
  at: isoAt(now),
  stream: 'stderr',
  text: 'worker restarted',
});
