import { screen, within } from '@testing-library/react';
import { NOW } from '../settings-test-helpers.tsx';

export const MAC = {
  id: '0f0d3f3e-6a47-4f4e-9a52-7e2f8f7d1a01',
  label: 'Mac',
  createdAt: new Date(2026, 10, 20, 9, 0).toISOString(),
  lastUsedAt: new Date(NOW.getTime() - 3 * 3_600_000).toISOString(),
  current: false,
};
export const PHONE = {
  ...MAC,
  id: '0f0d3f3e-6a47-4f4e-9a52-7e2f8f7d1a02',
  label: 'iPhone',
  lastUsedAt: null,
  current: true,
};

/** The "Entrada" section of the Ajustes screen. */
export const section = () => within(screen.getByRole('region', { name: 'Entrada' }));
