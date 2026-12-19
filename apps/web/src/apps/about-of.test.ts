import { expect, it } from 'vitest';
import { DEFAULT_APP_CARD, type AppCard } from '@vigia/shared';
import { aboutOf } from './about-of.ts';

const card = (patch: Partial<AppCard> = {}): AppCard => ({ ...DEFAULT_APP_CARD, ...patch });

it('picks the screen language when it is there', () => {
  const both = card({ aboutEs: 'Hola', aboutEn: 'Hello' });
  expect(aboutOf(both, 'es-ES')).toEqual({ text: 'Hola', lang: 'es' });
  expect(aboutOf(both, 'en')).toEqual({ text: 'Hello', lang: 'en' });
});

it('uses the other language when one is missing', () => {
  expect(aboutOf(card({ aboutEn: 'Hello' }), 'es')).toEqual({ text: 'Hello', lang: 'en' });
  expect(aboutOf(card({ aboutEs: 'Hola' }), 'en')).toEqual({ text: 'Hola', lang: 'es' });
});

it('returns null when there is no description at all', () => {
  expect(aboutOf(card(), 'es')).toBeNull();
});
