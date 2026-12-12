import { describe, expect, it } from 'vitest';
import { compareWeeks } from './trends-rules.ts';

const week = (value: number, days = 7) => ({ value, days });

describe('compareWeeks', () => {
  it('memory up 35 percent and 80 MB raises', () => {
    expect(compareWeeks('memory', week(228), week(308), 30)).toBe(35);
  });

  it('memory up 35 percent but 10 MB does not', () => {
    expect(compareWeeks('memory', week(30), week(40.5), 30)).toBeNull();
  });

  it('less than 5 days of data does not', () => {
    expect(compareWeeks('memory', week(228, 4), week(308), 30)).toBeNull();
    expect(compareWeeks('memory', week(228), week(308, 4), 30)).toBeNull();
  });

  it('cpu needs 2 points, errors need 20, response needs 100 ms', () => {
    expect(compareWeeks('cpu', week(5), week(7.5), 30)).toBe(50);
    expect(compareWeeks('cpu', week(5), week(6.5), 30)).toBeNull();
    expect(compareWeeks('errors', week(10), week(25), 30)).toBe(150);
    expect(compareWeeks('errors', week(5), week(15), 30)).toBeNull();
    expect(compareWeeks('response', week(300), week(420), 30)).toBe(40);
    expect(compareWeeks('response', week(100), week(150), 30)).toBeNull();
  });

  it('a rise under the percent limit does not raise', () => {
    expect(compareWeeks('memory', week(1000), week(1100), 30)).toBeNull();
  });

  it('errors from zero count as a full rise', () => {
    expect(compareWeeks('errors', week(0), week(30), 30)).toBe(100);
  });
});
