// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHARE, SHARE_IMAGE_FILE, shareTags } from './share-tags.ts';

const URL_OF_DEMO = 'https://vigia.mimbri.com/';

const EXPECTED: [attribute: 'name' | 'property', key: string, value: string][] = [
  ['name', 'description', SHARE.description],
  ['property', 'og:type', 'website'],
  ['property', 'og:site_name', 'Vigía'],
  ['property', 'og:locale', 'es_ES'],
  ['property', 'og:url', URL_OF_DEMO],
  ['property', 'og:title', SHARE.title],
  ['property', 'og:description', SHARE.description],
  ['property', 'og:image', `${URL_OF_DEMO}share.png`],
  ['property', 'og:image:type', 'image/png'],
  ['property', 'og:image:width', '1200'],
  ['property', 'og:image:height', '630'],
  ['property', 'og:image:alt', SHARE.imageAlt],
  ['name', 'twitter:card', 'summary_large_image'],
];

describe('link preview', () => {
  it('writes each tag once, with its value, and nothing else', () => {
    const lines = shareTags().split('\n').map((line) => line.trim());
    for (const [attribute, key, value] of EXPECTED) {
      const tag = `<meta ${attribute}="${key}" content="${value}" />`;
      expect(lines.filter((line) => line === tag), key).toHaveLength(1);
    }
    expect(lines).toHaveLength(EXPECTED.length);
  });
  it('has a title and a description that apps do not cut', () => {
    expect(SHARE.title.length).toBeLessThanOrEqual(60);
    expect(SHARE.description.length).toBeLessThanOrEqual(160);
  });
  it('has a 1200x630 image of 300 KB at most', () => {
    const png = readFileSync(new URL(`./${SHARE_IMAGE_FILE}`, import.meta.url));
    // Width and height sit in bytes 16 to 23 of every PNG.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(png.byteLength).toBeLessThanOrEqual(300_000);
  });
});
