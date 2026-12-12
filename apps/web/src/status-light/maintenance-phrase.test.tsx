import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { TrafficLight } from '@vigia/shared';
import { StatusLight } from './status-light.tsx';

const UNTIL = new Date(2030, 0, 1, 18, 30).toISOString();
const light = (subject: string): TrafficLight => ({
  level: 'green',
  reasons: [{ code: 'maintenance', subject, until: UNTIL }],
});

it('maintenance phrase names the app', () => {
  render(<StatusLight light={light('web')} lastKnownAt={null} />);
  expect(screen.getByText('En mantenimiento hasta las 18:30: web')).toBeInTheDocument();
});

it('maintenance of all reads as the whole server', () => {
  render(<StatusLight light={light('all')} lastKnownAt={null} />);
  expect(
    screen.getByText('En mantenimiento hasta las 18:30: todo el servidor'),
  ).toBeInTheDocument();
});
