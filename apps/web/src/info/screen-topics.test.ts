import { describe, expect, it } from 'vitest';
import en from '../i18n/locales/en.json';
import es from '../i18n/locales/es.json';
import { MENU_ITEMS } from '../shell/menu-items.ts';
import { SCREEN_TOPICS, topicOf } from './screen-topics.ts';

type Tree = { [key: string]: Tree | string };
const read = (tree: Tree, path: string): unknown => path.split('.').reduce<unknown>((node, key) => (node as Tree | undefined)?.[key], tree);
const text = (tree: Tree, path: string) => {
  const value = read(tree, path);
  return typeof value === 'string' && value.trim().length > 0;
};

const LANGUAGES: [string, Tree][] = [
  ['es', es],
  ['en', en],
];

describe('screen topics', () => {
  const menuIds = MENU_ITEMS.filter((item) => item.id !== 'info').map((item) => item.id);

  it.each(LANGUAGES)('every menu screen has its topic in %s', (_name, tree) => {
    for (const id of menuIds) {
      const topic = topicOf(id);
      expect(topic, `topic of ${id}`).toBeDefined();
      if (!topic) continue;
      expect(topic.parts.length, `${id} parts`).toBeGreaterThanOrEqual(2);
      expect(topic.steps, `${id} steps`).toBeGreaterThanOrEqual(2);
      expect(text(tree, `info.topics.${id}.what`), `${id}.what`).toBe(true);
      expect(text(tree, `info.topics.${id}.example`), `${id}.example`).toBe(true);
      for (const part of topic.parts) {
        expect(text(tree, part.label), `label ${part.label}`).toBe(true);
        expect(text(tree, `info.topics.${id}.parts.${part.id}`), `${id}.parts.${part.id}`).toBe(true);
      }
      for (let step = 1; step <= topic.steps; step += 1) {
        expect(text(tree, `info.topics.${id}.steps.${String(step)}`), `${id}.steps.${String(step)}`).toBe(true);
      }
    }
  });

  it('no topic is left without a screen', () => {
    expect(SCREEN_TOPICS.map((topic) => topic.id).sort()).toEqual([...menuIds].sort());
  });

  it.each(LANGUAGES)('every name used in a text is a part of its topic in %s', (_name, tree) => {
    for (const topic of SCREEN_TOPICS) {
      const texts = JSON.stringify(read(tree, `info.topics.${topic.id}`));
      const names = [...texts.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]);
      for (const name of names) expect(topic.parts.map((part) => part.id), `${topic.id} uses ${name ?? ''}`).toContain(name);
    }
  });
});
