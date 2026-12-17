import { describe, expect, it } from 'vitest';
import { DEFAULT_APP_CARD, appCardFromLabels } from './app-card.ts';

const labels = {
  'vigia.name': 'My shop',
  'vigia.about.es': 'Vende cosas.',
  'vigia.about.en': 'Sells things.',
  'vigia.kind': 'test',
  'vigia.group': 'Casa',
  'vigia.repo': 'someone/my-shop.web',
};
const full = {
  name: 'My shop',
  aboutEs: 'Vende cosas.',
  aboutEn: 'Sells things.',
  kind: 'test',
  group: 'Casa',
  repo: 'someone/my-shop.web',
};

describe('appCardFromLabels', () => {
  it('a full card is read', () => {
    expect(appCardFromLabels(labels)).toEqual(full);
  });

  it('no labels give the default card', () => {
    expect(appCardFromLabels(null)).toEqual(DEFAULT_APP_CARD);
    expect(appCardFromLabels(undefined)).toEqual(DEFAULT_APP_CARD);
    expect(appCardFromLabels({})).toEqual(DEFAULT_APP_CARD);
  });

  it.each([
    ['a name over 60 characters', 'vigia.name', 'n'.repeat(61), { name: null }],
    ['an about with a line break', 'vigia.about.es', 'uno\ndos', { aboutEs: null }],
    ['a blank group', 'vigia.group', '   ', { group: null }],
    ['a kind with capitals', 'vigia.kind', 'Panel', { kind: 'real' }],
    ['an unknown kind', 'vigia.kind', 'prod', { kind: 'real' }],
    ['a repo with two slashes', 'vigia.repo', 'a/b/c', { repo: null }],
    ['a repo written as an address', 'vigia.repo', 'https://github.com/a/b', { repo: null }],
  ])('invalid values count as absent: %s', (_case, label, value, expected) => {
    expect(appCardFromLabels({ ...labels, [label]: value })).toEqual({ ...full, ...expected });
  });

  it('values are trimmed', () => {
    expect(appCardFromLabels({ 'vigia.group': '  Casa ' }).group).toBe('Casa');
  });

  it('html is kept as plain text', () => {
    expect(appCardFromLabels({ 'vigia.name': '<b>x</b>' }).name).toBe('<b>x</b>');
  });

  it('exactly at the limit is valid', () => {
    const card = appCardFromLabels({
      'vigia.name': 'n'.repeat(60),
      'vigia.about.en': 'a'.repeat(200),
      'vigia.group': 'g'.repeat(40),
    });
    expect(card.name).toHaveLength(60);
    expect(card.aboutEn).toHaveLength(200);
    expect(card.group).toHaveLength(40);
  });
});
