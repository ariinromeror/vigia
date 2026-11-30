import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LanguageSwitch } from './language-switch.tsx';
import { ThemeSwitch } from './theme-switch.tsx';

describe('LanguageSwitch', () => {
  it('offers Español and English, with Español selected by default', () => {
    render(<LanguageSwitch />);
    expect(screen.getByRole('radiogroup', { name: 'Idioma' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Español' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'English' })).toHaveAttribute('lang', 'en');
  });
  it('choosing English sets <html lang>, stores it and switches the labels', async () => {
    render(<LanguageSwitch />);
    await userEvent.click(screen.getByRole('radio', { name: 'English' }));
    expect(document.documentElement).toHaveAttribute('lang', 'en');
    expect(localStorage.getItem('vigia.lang')).toBe('en');
    expect(screen.getByRole('radiogroup', { name: 'Language' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'English' })).toHaveAttribute('aria-checked', 'true');
  });
});

describe('ThemeSwitch', () => {
  it('offers Claro and Oscuro in a radiogroup named Tema', () => {
    render(<ThemeSwitch />);
    expect(screen.getByRole('radiogroup', { name: 'Tema' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Claro' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Oscuro' })).toBeInTheDocument();
  });
  it('choosing Oscuro sets data-theme=dark and stores it', async () => {
    render(<ThemeSwitch />);
    await userEvent.click(screen.getByRole('radio', { name: 'Oscuro' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem('vigia.theme')).toBe('dark');
    expect(screen.getByRole('radio', { name: 'Oscuro' })).toHaveAttribute('aria-checked', 'true');
  });
});
