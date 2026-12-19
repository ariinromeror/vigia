import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { DEFAULT_APP_CARD, type AppCard, type AppInfo } from '@vigia/shared';
import { LiveContext } from '../live/live-context.ts';
import { fakeLiveClient } from '../test/fake-live-client.ts';
import { mockApi } from '../test/fetch-mock.ts';
import { AppTopic } from './app-topic.tsx';
import { InfoHome } from './info-home.tsx';
import { InfoLayout } from './info-layout.tsx';
import { InfoNotFound } from './info-not-found.tsx';
import { ScreenTopic } from './screen-topic.tsx';

export function app(name: string, patch: Partial<AppInfo> = {}, card: Partial<AppCard> = {}): AppInfo {
  return {
    name,
    image: `${name}:1`,
    state: 'running',
    health: 'none',
    manageable: true,
    restartCount: 0,
    startedAt: null,
    cpuPct: null,
    memBytes: null,
    card: { ...DEFAULT_APP_CARD, ...card },
    ...patch,
  };
}

/** Info inside a router at `path`; `null` means the server answers 500, 'nodata' that no report arrived. */
export function renderInfo(path: string, apps: AppInfo[] | null | 'nodata') {
  mockApi({
    'GET /api/apps': () => {
      if (apps === null) return { status: 500, body: { error: 'BOOM' } };
      if (apps === 'nodata') return { status: 503, body: { error: 'NO_DATA' } };
      return { status: 200, body: { snapshot: { at: 'x', apps }, receivedAt: 'x' } };
    },
  });
  return render(
    <LiveContext value={fakeLiveClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="info" element={<InfoLayout />}>
            <Route index element={<InfoHome />} />
            <Route path="screen/:id" element={<ScreenTopic />} />
            <Route path="app/:name" element={<AppTopic />} />
            <Route path="*" element={<InfoNotFound />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </LiveContext>,
  );
}
