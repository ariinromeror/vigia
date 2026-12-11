import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { LiveContext } from '../live/live-context.ts';
import { fakeLiveClient } from '../test/fake-live-client.ts';
import { LogView } from './log-view.tsx';

function line(n: number, text = `line ${String(n)}`, stream: 'stdout' | 'stderr' = 'stdout') {
  return {
    type: 'log' as const,
    app: 'nube',
    line: { at: '2030-01-01T10:00:00.000Z', stream, text },
  };
}

it('log view keeps only last 1000 lines and filters text', async () => {
  const client = fakeLiveClient();
  render(
    <LiveContext value={client}>
      <LogView name="nube" />
    </LiveContext>,
  );
  expect(screen.getByText('Sin registros todavía')).toBeInTheDocument();
  act(() => {
    for (let n = 1; n <= 1005; n += 1) client.push('logs:nube', line(n));
  });
  expect(screen.getAllByRole('listitem')).toHaveLength(1000);
  expect(screen.queryByText('line 5')).not.toBeInTheDocument();
  expect(screen.getByText('line 6')).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Filtrar'), 'LINE 1005');
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(screen.getByText('line 1005')).toBeInTheDocument();
}, 20_000);

it('log view marks stderr with text and can pause', async () => {
  const client = fakeLiveClient();
  render(
    <LiveContext value={client}>
      <LogView name="nube" />
    </LiveContext>,
  );
  act(() => {
    client.push('logs:nube', line(1, 'boom', 'stderr'));
  });
  expect(screen.getByText('Error')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Pausar' }));
  act(() => {
    client.push('logs:nube', line(2, 'later'));
  });
  expect(screen.queryByText('later')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Seguir' }));
  expect(screen.getByText('later')).toBeInTheDocument();
});
