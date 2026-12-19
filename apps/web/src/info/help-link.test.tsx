import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { MENU_ITEMS } from '../shell/menu-items.ts';
import { HelpLink, screenIdOf } from './help-link.tsx';

describe('screenIdOf', () => {
  it.each(MENU_ITEMS.filter((item) => item.id !== 'info' && item.to))('finds the %s screen', (item) => {
    expect(screenIdOf(item.to ?? '')).toBe(item.id);
  });
  it('finds the screen of a page under it', () => {
    expect(screenIdOf('/apps/nube')).toBe('apps');
    expect(screenIdOf('/problems/1')).toBe('problems');
  });
  it('gives nothing inside Info or on an unknown address', () => {
    expect(screenIdOf('/info')).toBeNull();
    expect(screenIdOf('/info/screen/apps')).toBeNull();
    expect(screenIdOf('/nothing')).toBeNull();
  });
  it('compares whole segments', () => {
    expect(screenIdOf('/appsx')).toBeNull();
  });
});

describe('HelpLink', () => {
  it('links to the topic of the screen you are on', () => {
    render(
      <MemoryRouter initialEntries={['/apps/nube']}>
        <HelpLink />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /apps/i })).toHaveAttribute('href', '/info/screen/apps');
  });
  it('is not shown inside Info', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/info/app/nube']}>
        <HelpLink />
      </MemoryRouter>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
