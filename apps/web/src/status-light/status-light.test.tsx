import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { TrafficLight } from '@vigia/shared';
import { StatusLight } from './status-light.tsx';

const AT = new Date(2030, 0, 1, 9, 5).toISOString();

it('status light adds and N more things when several reasons', () => {
  const light: TrafficLight = {
    level: 'red',
    reasons: [
      { code: 'app-stopped', subject: 'nube', since: AT },
      { code: 'disk-high', value: 91 },
      { code: 'temp-high', value: 85 },
    ],
  };
  render(<StatusLight light={light} lastKnownAt={null} />);
  expect(screen.getByText('Problema')).toBeInTheDocument();
  expect(screen.getByText(/Tu app nube no responde desde las 09:05/)).toHaveTextContent(
    '… y 2 cosas más',
  );
});

it('status light gatekeeper-silent shows the last-known time', () => {
  const light: TrafficLight = { level: 'red', reasons: [{ code: 'gatekeeper-silent' }] };
  render(<StatusLight light={light} lastKnownAt={AT} />);
  expect(
    screen.getByText('La parte de Vigía que mide el servidor no responde desde las 09:05'),
  ).toBeInTheDocument();
});

it('status light gatekeeper-silent without a time omits the hour', () => {
  const light: TrafficLight = { level: 'red', reasons: [{ code: 'gatekeeper-silent' }] };
  render(<StatusLight light={light} lastKnownAt={null} />);
  expect(
    screen.getByText('La parte de Vigía que mide el servidor no responde'),
  ).toBeInTheDocument();
});
