import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInfo } from './info-test-kit.tsx';

describe('ScreenTopic', () => {
  it('explains a screen with what it has, the steps and an example', async () => {
    renderInfo('/info/screen/apps', []);
    expect(await screen.findByRole('heading', { level: 1, name: 'Apps' })).toBeInTheDocument();
    const touch = screen.getByRole('list', { name: 'Qué puedes tocar' });
    expect(within(touch).getByText(/Reiniciar/)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Paso a paso' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Un ejemplo' })).toBeInTheDocument();
  });

  it('uses the same button names as the screen itself', async () => {
    renderInfo('/info/screen/apps', []);
    const steps = await screen.findByRole('list', { name: 'Paso a paso' });
    expect(within(steps).getByText('Pulsa «Reiniciar».')).toBeInTheDocument();
  });

  it('links back to the screen', async () => {
    renderInfo('/info/screen/problems', []);
    expect(await screen.findByRole('link', { name: /Abrir Problemas/ })).toHaveAttribute('href', '/problems');
  });

  it('says so when the screen has no topic', async () => {
    renderInfo('/info/screen/nothing', []);
    expect(await screen.findByText('Ese tema no existe')).toBeInTheDocument();
  });

  it('is listed even without app data', async () => {
    renderInfo('/info/screen/home', null);
    expect(await screen.findByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument();
  });
});
