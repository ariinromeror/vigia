import { act, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

const destroy = vi.fn();
const created = vi.fn();
vi.mock('uplot', () => ({
  default: class {
    constructor(...args: unknown[]) {
      created(...args);
    }
    destroy = destroy;
    setSize = vi.fn();
    setData = vi.fn();
  },
}));
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe = vi.fn();
    disconnect = vi.fn();
  },
);

import { fadeToTheme } from '../theme/theme-store.ts';
import { TimeChart } from './time-chart.tsx';

beforeEach(() => {
  destroy.mockClear();
  created.mockClear();
});

it('time chart renders a labelled image and destroys on unmount', () => {
  const { unmount } = render(
    <TimeChart
      title="CPU"
      unit="%"
      ariaLabel="CPU use over the last hour"
      height={160}
      times={[1, 2, 3]}
      series={[{ label: 'CPU', color: 'accent', values: [1, null, 3] }]}
    />,
  );
  expect(screen.getByRole('img', { name: 'CPU use over the last hour' })).toBeInTheDocument();
  expect(screen.getByText('CPU')).toBeInTheDocument();
  expect(created).toHaveBeenCalledOnce();
  unmount();
  expect(destroy).toHaveBeenCalledOnce();
});

it('the chart is painted again when the fade ends', () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
  vi.useFakeTimers();
  try {
    render(
      <TimeChart
        title="CPU"
        unit="%"
        ariaLabel="CPU use"
        height={160}
        times={[1, 2, 3]}
        series={[{ label: 'CPU', color: 'accent', values: [1, 2, 3] }]}
      />,
    );
    expect(created).toHaveBeenCalledTimes(1);
    act(() => {
      fadeToTheme('dark');
    });
    expect(created).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(created).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});
