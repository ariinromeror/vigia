import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FaroScene } from './faro-scene.tsx';
import { useLamp } from './use-lamp.ts';

function Lighthouse() {
  const lamp = useLamp();
  return <FaroScene theme={lamp.theme} used={lamp.used} onFlip={lamp.flip} />;
}

describe('the lighthouse lamp', () => {
  it('the lamp switches the theme and remembers it', async () => {
    render(<Lighthouse />);
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar a modo oscuro' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem('vigia.theme')).toBe('dark');
    expect(screen.getByRole('button', { name: 'Cambiar a modo claro' })).toBeInTheDocument();
  });

  it('the lamp works with Enter and Space', async () => {
    render(<Lighthouse />);
    screen.getByRole('button', { name: 'Cambiar a modo oscuro' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    await userEvent.keyboard(' ');
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });

  it('the hint goes away after the first use', async () => {
    render(<Lighthouse />);
    const hint = screen.getByText('Pulsa la luz para cambiar el modo');
    expect(hint).not.toHaveClass('faro-hint--gone');
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar a modo oscuro' }));
    expect(hint).toHaveClass('faro-hint--gone');
  });
});
