import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_APP_CARD, type AppInfo } from '@vigia/shared';
import { callsTo, mockApi } from '../test/fetch-mock.ts';
import { AppActions } from './app-actions.tsx';

function app(over: Partial<AppInfo> = {}): AppInfo {
  return {
    name: 'nube',
    image: 'nextcloud',
    state: 'running',
    health: 'healthy',
    manageable: true,
    restartCount: 0,
    startedAt: null,
    cpuPct: null,
    memBytes: null,
    card: DEFAULT_APP_CARD,
    ...over,
  };
}

describe('AppActions', () => {
  it('running app shows restart and stop', () => {
    render(<AppActions app={app()} onDone={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Reiniciar' })).toHaveClass('btn-primary');
    expect(screen.getByRole('button', { name: 'Parar' })).toHaveClass('btn-danger');
    expect(screen.queryByRole('button', { name: 'Arrancar' })).not.toBeInTheDocument();
  });

  it('stopped app shows start', () => {
    render(<AppActions app={app({ state: 'exited' })} onDone={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Arrancar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reiniciar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Parar' })).not.toBeInTheDocument();
  });

  it('not manageable shows the sentence and no buttons', () => {
    render(<AppActions app={app({ manageable: false })} onDone={vi.fn()} />);
    expect(screen.getByText('Esta app no se puede manejar desde el panel.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('success shows done message', async () => {
    const fetchMock = mockApi({
      'POST /api/apps/nube/actions': () => ({
        status: 200,
        body: { app: 'nube', action: 'restart', ok: true },
      }),
    });
    const onDone = vi.fn();
    const user = userEvent.setup();
    render(<AppActions app={app()} onDone={onDone} />);
    await user.click(screen.getByRole('button', { name: 'Reiniciar' }));
    await user.type(screen.getByLabelText('Código de 6 cifras'), '123456');
    await user.click(screen.getByRole('button', { name: 'Reiniciar nube' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Hecho: reiniciaste nube');
    expect(onDone).toHaveBeenCalledOnce();
    const init = callsTo(fetchMock, 'POST /api/apps/nube/actions')[0]?.[1];
    expect(JSON.parse(init?.body as string)).toEqual({ action: 'restart', code: '123456' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
