import { act, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, expect, it } from 'vitest';
import { DEFAULT_APP_CARD, type AppCard } from '@vigia/shared';
import { i18n } from '../i18n/index.ts';
import { CardFacts } from './card-facts.tsx';

const card = (patch: Partial<AppCard> = {}): AppCard => ({ ...DEFAULT_APP_CARD, ...patch });
const BOTH = card({ aboutEs: 'Guarda las fotos', aboutEn: 'Keeps the photos' });

async function show(value: AppCard, language = 'es') {
  await act(() => i18n.changeLanguage(language));
  render(
    <I18nextProvider i18n={i18n}>
      <CardFacts card={value} />
    </I18nextProvider>,
  );
}

afterEach(async () => {
  await i18n.changeLanguage('es');
});

it('tells what the app is for in the screen language', async () => {
  await show(BOTH);
  expect(screen.getByText('Guarda las fotos')).toBeInTheDocument();
  expect(screen.queryByText('Keeps the photos')).not.toBeInTheDocument();
});

it('speaks English when the screen does', async () => {
  await show(BOTH, 'en');
  expect(screen.getByText('Keeps the photos')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'App card' })).toHaveTextContent('Real');
});

it('falls back to the other language and says which one it is', async () => {
  await show(card({ aboutEn: 'Keeps the photos' }));
  expect(screen.getByText('Keeps the photos')).toHaveAttribute('lang', 'en');
});

it('says there is no description, no box and no code', async () => {
  await show(card());
  expect(screen.getByText('Sin descripción')).toBeInTheDocument();
  expect(screen.getByText('Sin clasificar')).toBeInTheDocument();
  expect(screen.getByText('—')).toBeInTheDocument();
});

it('shows box, type and code', async () => {
  await show(card({ group: 'Casa', kind: 'panel', repo: 'someone/photos' }));
  expect(screen.getByText('Casa')).toBeInTheDocument();
  expect(screen.getByText('Pieza de Vigía')).toBeInTheDocument();
  expect(screen.getByText('someone/photos')).toBeInTheDocument();
});
