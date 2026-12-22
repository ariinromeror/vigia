import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { repairLink } from '@vigia/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getNetwork, setNetwork } from '../api/network.ts';
import { DeepReview } from './deep-review.tsx';

function touch(on: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: on && query.includes('coarse'),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}
const original = getNetwork();
beforeEach(() => {
  touch(false);
});
afterEach(() => {
  setNetwork(original);
});

describe('DeepReview (Revisión a fondo)', () => {
  it('on a computer opens /reparar semana in the Vigía repository and offers «Copiar texto»', () => {
    render(<DeepReview />);
    const link = screen.getByRole('link', { name: 'Revisión a fondo' });
    expect(link).toHaveAttribute('href', repairLink('week', null));
    expect(new URL(link.getAttribute('href') ?? '').searchParams.get('q')).toBe('/reparar semana');
    expect(screen.getByRole('button', { name: 'Copiar texto' })).toBeInTheDocument();
  });

  it('copies the command and says «Copiado» in a live region', async () => {
    const user = userEvent.setup();
    render(<DeepReview />);
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await user.click(screen.getByRole('button', { name: 'Copiar texto' }));
    expect(writeText).toHaveBeenCalledWith('/reparar semana');
    const said = await screen.findByText('Copiado');
    expect(said.closest('[aria-live]')).not.toBeNull();
  });

  it('on a touch screen there is only «Copiar texto»', () => {
    touch(true);
    render(<DeepReview />);
    expect(screen.queryByRole('link', { name: 'Revisión a fondo' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Copiar texto' })).toBeInTheDocument();
  });

  it('in the demo it opens and copies nothing, and says so', async () => {
    const user = userEvent.setup();
    setNetwork({ ...original, demo: true });
    render(<DeepReview />);
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const link = screen.getByRole('link', { name: 'Revisión a fondo' });
    expect(link).toHaveAttribute('href', '#');
    await user.click(link);
    expect(await screen.findByText('En la demo no se abre nada')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copiar texto' }));
    expect(writeText).not.toHaveBeenCalled();
  });
});
