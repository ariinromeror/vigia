import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const publicFile = (name: string) => readFileSync(new URL(`../../public/${name}`, import.meta.url));
const mockup = (name: string) =>
  readFileSync(new URL(`../../../../design/mockups/login-faro/${name}`, import.meta.url), 'utf8');

/** PNG header: width at byte 16, height at 20, colour type at 25 (2 = RGB, no alpha). */
function header(png: Buffer) {
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20), colourType: png[25] };
}

describe('app icons', () => {
  it.each([
    ['icon-192.png', 192],
    ['icon-512.png', 512],
    ['apple-touch-icon.png', 180],
  ])('the three PNG icons have their size and no transparency (%s)', (name, size) => {
    expect(header(publicFile(name))).toEqual({ width: size, height: size, colourType: 2 });
  });

  it('the small icon is the lighthouse', () => {
    expect(publicFile('icon.svg').toString('utf8')).toBe(mockup('icon-small.svg'));
  });

  it('the page links the tab icon', () => {
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    expect(html).toContain('<link rel="icon" type="image/svg+xml" href="/icon.svg" />');
  });
});
