import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import type { TrafficLight } from '@vigia/shared';
import { LiveContext } from '../live/live-context.ts';
import { fakeLiveClient } from '../test/fake-live-client.ts';
import { mockApi } from '../test/fetch-mock.ts';
import { HOST } from '../test/host-fixture.ts';
import { HomePage } from './home-page.tsx';

vi.mock('../charts/time-chart.tsx', () => ({
  TimeChart: ({ title }: { title: string }) => <p>{title}</p>,
}));

function renderHome(light: TrafficLight) {
  mockApi({
    'GET /api/status/traffic-light': () => ({ status: 200, body: light }),
    'GET /api/host/status': () => ({
      status: 200,
      body: { status: HOST, receivedAt: HOST.at },
    }),
    'GET /api/metrics/host?range=24h': () => ({
      status: 200,
      body: { range: '24h', bucketS: 300, points: [] },
    }),
  });
  const client = fakeLiveClient();
  render(
    <LiveContext value={client}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </LiveContext>,
  );
  return client;
}

it('home shows phrase from first reason', async () => {
  renderHome({
    level: 'red',
    reasons: [{ code: 'app-stopped', subject: 'nube', since: '2030-01-01T09:05:00' }],
  });
  expect(await screen.findByText(/Tu app nube no responde desde las/)).toBeInTheDocument();
  expect(screen.getByText('Problema')).toBeInTheDocument();
});

it('home shows all fine when green', async () => {
  const client = renderHome({ level: 'green', reasons: [] });
  expect(await screen.findByText('Todo bien')).toBeInTheDocument();
  act(() => {
    client.push('traffic-light', {
      type: 'traffic-light',
      data: { level: 'yellow', reasons: [{ code: 'disk-high', value: 91 }] },
    });
  });
  expect(screen.getByText('Atención')).toBeInTheDocument();
});
