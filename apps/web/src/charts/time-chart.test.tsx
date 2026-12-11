import { render, screen } from '@testing-library/react';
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
