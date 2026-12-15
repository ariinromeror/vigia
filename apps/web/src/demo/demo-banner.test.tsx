import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { act } from 'react';
import { applyLanguage } from '../i18n/index.ts';
import { DemoBanner } from './demo-banner.tsx';

describe('DemoBanner', () => {
  it('banner shows the notice in Spanish and in English', () => {
    render(<DemoBanner />);
    const region = screen.getByRole('region', { name: 'Aviso de demo' });
    expect(region).toHaveTextContent('Demo con datos simulados: nada se conecta a un servidor real.');
    act(() => {
      applyLanguage('en');
    });
    expect(screen.getByRole('region', { name: 'Demo notice' })).toHaveTextContent(
      'Demo with simulated data: nothing connects to a real server.',
    );
  });

  it('banner links to the repository safely', () => {
    render(<DemoBanner />);
    const link = screen.getByRole('link', { name: 'Ver el código' });
    expect(link).toHaveAttribute('href', 'https://github.com/ariinromeror/vigia');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noreferrer noopener');
    act(() => {
      applyLanguage('en');
    });
    expect(screen.getByRole('link', { name: 'View the code' })).toBeInTheDocument();
  });

  it('banner has the language and theme switches', () => {
    render(<DemoBanner />);
    expect(screen.getByRole('radiogroup', { name: 'Idioma' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Tema' })).toBeInTheDocument();
  });
});
