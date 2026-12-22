import { markData } from './data-mark.ts';

export const iso = (d: Date): string => d.toISOString();

export function bytes(n: number): string {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1)} GiB`;
  return `${(n / 1024 ** 2).toFixed(0)} MiB`;
}

/** Cuts a text from outside to `max` characters, so one huge line cannot eat the whole report. */
export const cut = (text: string, max: number): string => (text.length > max ? `${text.slice(0, max)}…` : text);

/** Text from outside, wrapped and cut. */
export const data = (text: string, nonce: string, max = 1000): string => markData(cut(text, max), nonce);

export const section = (title: string, ...body: string[]): string => `## ${title}\n${body.join('\n')}`;
