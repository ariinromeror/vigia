import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LanguageSwitch } from './language-switch.tsx';
import { ThemeSwitch } from './theme-switch.tsx';
import { fadeToLanguage } from './fade-language.ts';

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

describe('two switches on one page', () => {
  it('two switches on the page always agree', async () => {
    render(
      <>
        <ThemeSwitch />
        <ThemeSwitch />
      </>,
    );
    const [first, second] = screen.getAllByRole('radio', { name: 'Oscuro' });
    await userEvent.click(first as HTMLElement);
    expect(first).toHaveAttribute('aria-checked', 'true');
    expect(second).toHaveAttribute('aria-checked', 'true');
  });
});

describe('the language fade', () => {
  it('marks <html> while the panel appears again and clears it after 200 ms', () => {
    vi.useFakeTimers();
    try {
      fadeToLanguage('en');
      expect(document.documentElement).toHaveClass('lang-fade');
      expect(document.documentElement).toHaveAttribute('lang', 'en');
      vi.advanceTimersByTime(200);
      expect(document.documentElement).not.toHaveClass('lang-fade');
    } finally {
      vi.useRealTimers();
    }
  });
});
