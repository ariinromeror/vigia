import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useNavigate } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VisitRecap } from '@vigia/shared';
import { callsTo, mockApi } from '../test/fetch-mock.ts';
import { useVisit } from './visit-context.ts';
import { VisitProvider } from './visit-provider.tsx';

const RECAP: VisitRecap = {
  from: '2026-12-19T01:00:00.000Z',
  to: '2026-12-19T09:00:00.000Z',
  downs: 2,
  outages: 0,
  problems: 0,
  backupsOk: 1,
  backupsLocal: 0,
  backupsFailed: 0,
  repaired: 0,
  cameBack: 0,
};

function Probe() {
  const recap = useVisit();
  const navigate = useNavigate();
  return (
    <>
      <p>{recap ? `downs ${String(recap.downs)}` : 'no recap'}</p>
      <button
        type="button"
        onClick={() => {
          void navigate('/next');
        }}
      >
        go
      </button>
    </>
  );
}

function renderProvider() {
  return render(
    <MemoryRouter>
      <VisitProvider>
        <Probe />
      </VisitProvider>
    </MemoryRouter>,
  );
}

const comeBack = () => {
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
};

describe('VisitProvider', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T12:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('opening counts', async () => {
    const api = mockApi({ 'POST /api/visit': () => ({ status: 200, body: { recap: RECAP } }) });
    renderProvider();
    expect(await screen.findByText('downs 2')).toBeInTheDocument();
    expect(callsTo(api, 'POST /api/visit')).toHaveLength(1);
  });

  it('coming back to the tab counts, once a minute', async () => {
    const api = mockApi({ 'POST /api/visit': () => ({ status: 200, body: { recap: null } }) });
    renderProvider();
    await waitFor(() => { expect(callsTo(api, 'POST /api/visit')).toHaveLength(1); });
    act(() => {
      comeBack();
    });
    vi.setSystemTime(new Date('2026-12-19T12:00:30Z'));
    act(() => {
      comeBack();
    });
    expect(callsTo(api, 'POST /api/visit')).toHaveLength(1);
    vi.setSystemTime(new Date('2026-12-19T12:01:01Z'));
    act(() => {
      comeBack();
    });
    await waitFor(() => { expect(callsTo(api, 'POST /api/visit')).toHaveLength(2); });
  });

  it('changing screen counts', async () => {
    const api = mockApi({ 'POST /api/visit': () => ({ status: 200, body: { recap: null } }) });
    renderProvider();
    await waitFor(() => { expect(callsTo(api, 'POST /api/visit')).toHaveLength(1); });
    vi.setSystemTime(new Date('2026-12-19T12:02:00Z'));
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    await waitFor(() => { expect(callsTo(api, 'POST /api/visit')).toHaveLength(2); });
  });

  it('a failed call is tried again on the next move', async () => {
    let fail = true;
    const api = mockApi({
      'POST /api/visit': () => (fail ? { status: 500 } : { status: 200, body: { recap: RECAP } }),
    });
    renderProvider();
    await waitFor(() => { expect(callsTo(api, 'POST /api/visit')).toHaveLength(1); });
    fail = false;
    act(() => {
      comeBack();
    });
    expect(await screen.findByText('downs 2')).toBeInTheDocument();
    expect(callsTo(api, 'POST /api/visit')).toHaveLength(2);
  });

  it('nothing shows when the visit call fails', async () => {
    const api = mockApi({ 'POST /api/visit': () => ({ status: 500 }) });
    renderProvider();
    await waitFor(() => { expect(callsTo(api, 'POST /api/visit')).toHaveLength(1); });
    expect(screen.getByText('no recap')).toBeInTheDocument();
  });

  it('a failed call keeps the recap already shown', async () => {
    let fail = false;
    mockApi({ 'POST /api/visit': () => (fail ? { status: 500 } : { status: 200, body: { recap: RECAP } }) });
    renderProvider();
    expect(await screen.findByText('downs 2')).toBeInTheDocument();
    fail = true;
    vi.setSystemTime(new Date('2026-12-19T12:05:00Z'));
    act(() => {
      comeBack();
    });
    await act(() => Promise.resolve());
    expect(screen.getByText('downs 2')).toBeInTheDocument();
  });
});
