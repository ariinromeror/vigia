import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import type { TrafficLight } from '@vigia/shared';
import { LiveContext } from '../live/live-context.ts';
import { fakeLiveClient } from '../test/fake-live-client.ts';
import { callsTo, mockApi, type MockReply } from '../test/fetch-mock.ts';
import { HOST } from '../test/host-fixture.ts';
import { ServerPage } from './server-page.tsx';

vi.mock('../charts/time-chart.tsx', () => ({
  TimeChart: ({ title }: { title: string }) => <p>{title}</p>,
}));

const GREEN: TrafficLight = { level: 'green', reasons: [] };
const SILENT: TrafficLight = { level: 'red', reasons: [{ code: 'gatekeeper-silent' }] };
const POINT = { t: '2030-01-01T00:00:00.000Z', cpu: 10, mem: 1e9, swap: 0, disk: 5e10 };
const HISTORY = (points: object[]) => ({ range: '24h', bucketS: 300, points });

function renderServer(options: {
  light: TrafficLight;
  points: object[];
  hostStatus?: MockReply;
  withHost?: boolean;
}) {
  const fetchMock = mockApi({
    'GET /api/status/traffic-light': () => ({ status: 200, body: options.light }),
    'GET /api/host/status': () =>
      options.hostStatus ?? {
        status: 200,
        body: { status: HOST, receivedAt: '2030-01-01T10:42:00' },
      },
    'GET /api/metrics/host?range=24h': () => ({ status: 200, body: HISTORY(options.points) }),
    'GET /api/metrics/host?range=7d': () => ({ status: 200, body: HISTORY(options.points) }),
  });
  const client = fakeLiveClient();
  render(
    <LiveContext value={client}>
      <MemoryRouter>
        <ServerPage />
      </MemoryRouter>
    </LiveContext>,
  );
  if (options.withHost) {
    act(() => {
      client.push('host', { type: 'host', data: HOST });
    });
  }
  return fetchMock;
}

it('range control asks 7d history', async () => {
  const fetchMock = renderServer({ light: GREEN, points: [POINT] });
  expect(await screen.findByRole('radio', { name: '24 h', checked: true })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('radio', { name: '7 d' }));
  await waitFor(() => {
    expect(callsTo(fetchMock, 'GET /api/metrics/host?range=7d')).toHaveLength(1);
  });
});

it('server page shows the silent notice with the last time', async () => {
  renderServer({ light: SILENT, points: [POINT] });
  const notice = await screen.findByRole('alert');
  expect(notice).toHaveTextContent('No llegan medidas del servidor');
  await waitFor(() => {
    expect(notice).toHaveTextContent('no responde desde las 10:42');
  });
  expect(screen.getByText('Procesador', { selector: 'p' })).toBeInTheDocument();
});

it('check now reloads host status and hides the notice', async () => {
  const fetchMock = renderServer({ light: SILENT, points: [POINT] });
  await userEvent.click(await screen.findByRole('button', { name: 'Comprobar ahora' }));
  expect(await screen.findByText('Medida recibida')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(callsTo(fetchMock, 'GET /api/host/status').length).toBeGreaterThanOrEqual(2);
});

it('check now with 503 says still no measurements', async () => {
  renderServer({
    light: SILENT,
    points: [POINT],
    hostStatus: { status: 503, body: { error: 'NO_DATA' } },
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Comprobar ahora' }));
  expect(await screen.findByText('Todavía sin medidas')).toHaveAttribute('role', 'status');
  expect(screen.getByRole('alert')).toBeInTheDocument();
});

it('server page shows empty state without data', async () => {
  renderServer({ light: GREEN, points: [] });
  expect(await screen.findByText('Aún no hay medidas')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('server page shows live kpis and the chart cards', async () => {
  renderServer({ light: GREEN, points: [POINT], withHost: true });
  expect(await screen.findByText('Encendido')).toBeInTheDocument();
  expect(screen.getByText('Memoria', { selector: '.kpi-label' }).parentElement).toHaveTextContent(
    '2,9 GB',
  );
  expect(await screen.findByRole('heading', { name: 'Red' })).toBeInTheDocument();
});
