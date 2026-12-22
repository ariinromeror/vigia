import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { BACKGROUND_RELOAD_HEADER, type LiveTopic } from '@vigia/shared';
import { describe, expect, it, vi } from 'vitest';
import { listBody, problem } from '../problems/problem-fixture.ts';
import { useProblems } from '../problems/use-problems.ts';
import { NO_SCORE } from '../repairs/repairs-fixture.ts';
import { useRepairs } from '../repairs/use-repairs.ts';
import { useNoiseRules } from '../settings/noise-rules/use-noise-rules.ts';
import { fakeLiveClient } from '../test/fake-live-client.ts';
import { useTimeline } from '../timeline/use-timeline.ts';
import { LiveContext } from './live-context.ts';

/** Answers every GET with `body`; `down` makes the next calls fail. */
function fakeServer(body: (path: string) => unknown) {
  const state = { down: false };
  const fetchMock = vi.fn<(path: string, init?: RequestInit) => Promise<Response>>((path) =>
    Promise.resolve(
      state.down
        ? new Response(null, { status: 503 })
        : new Response(JSON.stringify(body(path)), { status: 200 }),
    ),
  );
  vi.stubGlobal('fetch', fetchMock);
  const marks = () => fetchMock.mock.calls.map(([, init]) => new Headers(init?.headers).get(BACKGROUND_RELOAD_HEADER));
  return { state, fetchMock, marks };
}

function setup<T>(hook: () => T) {
  const client = fakeLiveClient();
  const wrapper = ({ children }: { children: ReactNode }) => <LiveContext value={client}>{children}</LiveContext>;
  const view = renderHook(hook, { wrapper });
  const notice = (topic: LiveTopic) => {
    act(() => {
      client.push(topic, { type: topic === 'timeline' ? 'timeline-changed' : 'problems-changed' });
    });
  };
  return { view, notice };
}

const SCREENS = [
  {
    name: 'problems',
    topic: 'problems',
    hook: () => useProblems({}),
    body: () => listBody([problem()]),
  },
  {
    name: 'timeline',
    topic: 'timeline',
    hook: () => useTimeline({ kinds: [] }),
    body: () => ({ events: [], truncated: false }),
  },
  {
    name: 'repairer',
    topic: 'problems',
    hook: () => useRepairs(),
    body: (path: string) => (path.endsWith('scoreboard') ? NO_SCORE : { items: [] }),
  },
  {
    name: 'noise rules',
    topic: 'problems',
    hook: () => useNoiseRules(),
    body: () => ({ items: [] }),
  },
] as const;

const onScreen = (value: object) => ('rules' in value ? value.rules : (value as { data: unknown }).data);

describe.each(SCREENS)('$name after a change notice', ({ topic, hook, body }) => {
  it('keeps what is on screen when the reload fails', async () => {
    const server = fakeServer(body);
    const { view, notice } = setup<object>(hook);
    await waitFor(() => {
      expect(onScreen(view.result.current)).not.toBeNull();
    });
    const shown = onScreen(view.result.current);
    const before = server.fetchMock.mock.calls.length;
    server.state.down = true;
    notice(topic);
    await waitFor(() => {
      expect(server.fetchMock.mock.calls.length).toBeGreaterThan(before);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(view.result.current).toMatchObject({ failed: false });
    expect(onScreen(view.result.current)).toBe(shown);
  });

  it('marks only the reload as background', async () => {
    const server = fakeServer(body);
    const { view, notice } = setup<object>(hook);
    await waitFor(() => {
      expect(onScreen(view.result.current)).not.toBeNull();
    });
    const first = server.marks().length;
    expect(server.marks()).not.toContain('1');
    notice(topic);
    await waitFor(() => {
      expect(server.marks().length).toBe(first * 2);
    });
    expect(server.marks().slice(first)).toEqual(Array<string>(first).fill('1'));
  });
});

describe('a load the person asked for', () => {
  it('still says it failed when the filters change', async () => {
    const server = fakeServer(() => listBody([problem()]));
    const client = fakeLiveClient();
    const view = renderHook(({ q }) => useProblems({ q }), {
      initialProps: { q: '' },
      wrapper: ({ children }: { children: ReactNode }) => <LiveContext value={client}>{children}</LiveContext>,
    });
    await waitFor(() => {
      expect(view.result.current.data).not.toBeNull();
    });
    act(() => {
      client.push('problems', { type: 'problems-changed' });
    });
    server.state.down = true;
    view.rerender({ q: 'nube' });
    await waitFor(() => {
      expect(view.result.current.failed).toBe(true);
    });
    expect(server.marks().at(-1)).toBeNull();
  });
});
