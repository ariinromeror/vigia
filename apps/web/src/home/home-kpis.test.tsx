import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { APPS, HOST } from '../test/host-fixture.ts';
import { HomeKpis } from './home-kpis.tsx';

it('home kpis show live memory and disk', () => {
  render(<HomeKpis host={HOST} apps={APPS} />);
  expect(screen.getByText('Procesador').parentElement).toHaveTextContent('14 %');
  expect(screen.getByText('Memoria').parentElement).toHaveTextContent('2,9 GB');
  expect(screen.getByText('Memoria').parentElement).toHaveTextContent('de 3,8 GB');
  expect(screen.getByText('Disco').parentElement).toHaveTextContent('39 %');
  expect(screen.getByText('Disco').parentElement).toHaveTextContent('Quedan 93,0 GB libres');
  expect(screen.getByText('Apps funcionando').parentElement).toHaveTextContent('2 de 3');
});

it('home kpis show a dash when temperature is null', () => {
  render(<HomeKpis host={{ ...HOST, tempC: null }} apps={APPS} />);
  const tile = screen.getByText('Temperatura').parentElement;
  expect(tile).toHaveTextContent('—');
  expect(tile).not.toHaveTextContent('°C');
});
