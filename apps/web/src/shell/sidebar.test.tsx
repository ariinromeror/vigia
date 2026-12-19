import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { Sidebar } from './sidebar.tsx';

function renderSidebar(onClose = vi.fn()) {
  render(
    <MemoryRouter>
      <Sidebar open navRef={createRef<HTMLElement>()} username="ana" onClose={onClose} onSignOut={vi.fn()} />
    </MemoryRouter>,
  );
  return onClose;
}

describe('Sidebar Info entry', () => {
  it('stays marked on the pages under Info', () => {
    render(
      <MemoryRouter initialEntries={['/info/app/nube']}>
        <Sidebar open navRef={createRef<HTMLElement>()} username="ana" onClose={vi.fn()} onSignOut={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Info' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Ajustes' })).not.toHaveAttribute('aria-current');
  });
});

describe('Sidebar footer', () => {
  it('the menu offers language and theme', () => {
    renderSidebar();
    expect(screen.getByRole('radiogroup', { name: 'Idioma' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Tema' })).toBeInTheDocument();
  });

  it('changing the theme keeps the menu open', async () => {
    const onClose = renderSidebar();
    await userEvent.click(screen.getByRole('radio', { name: 'Oscuro' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('changing the language keeps the menu open', async () => {
    const onClose = renderSidebar();
    await userEvent.click(screen.getByRole('radio', { name: 'English' }));
    expect(onClose).not.toHaveBeenCalled();
  });
});
