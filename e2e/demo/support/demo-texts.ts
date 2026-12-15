import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { TestInfo } from '@playwright/test';

type Language = 'es' | 'en';

const cache = new Map<Language, unknown>();

export function languageOf(info: TestInfo): Language {
  return info.project.name.endsWith('-en') ? 'en' : 'es';
}

function load(language: Language): unknown {
  let json = cache.get(language);
  if (json === undefined) {
    json = JSON.parse(readFileSync(resolve(process.cwd(), `apps/web/src/i18n/locales/${language}.json`), 'utf8'));
    cache.set(language, json);
  }
  return json;
}

/** The UI text for a dotted i18n key in the language of this project, e.g. text('en', 'menu.items.apps'). */
export function text(language: Language, key: string, values: Record<string, string> = {}): string {
  let node = load(language);
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null || !(part in node)) throw new Error(`DEMO_TEXT_KEY_MISSING: ${key}`);
    node = (node as Record<string, unknown>)[part];
  }
  if (typeof node !== 'string') throw new Error(`DEMO_TEXT_NOT_A_STRING: ${key}`);
  return Object.entries(values).reduce((out, [name, value]) => out.replaceAll(`{{${name}}}`, value), node);
}
