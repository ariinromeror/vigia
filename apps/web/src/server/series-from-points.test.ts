import { expect, it } from 'vitest';
import { parsePoints, seriesFromPoints } from './series-from-points.ts';

const GB = 1024 ** 3;

const BODY = {
  range: '24h',
  bucketS: 300,
  points: [
    {
      t: '2030-01-01T00:00:00.000Z',
      cpu: 10,
      mem: 2 * GB,
      swap: 0,
      disk: 60 * GB,
      temp: 50,
      load1: 0.5,
      rx: 2048,
      tx: 1024,
      battery: null,
    },
    {
      t: '2030-01-01T00:05:00.000Z',
      cpu: null,
      mem: null,
      swap: null,
      disk: null,
      temp: null,
      load1: null,
      rx: null,
      tx: null,
      battery: null,
    },
  ],
};

it('series from points maps bytes to GB and keeps nulls', () => {
  const series = seriesFromPoints(parsePoints(BODY));
  expect(series.times).toEqual([1893456000, 1893456300]);
  expect(series.memGb).toEqual([2, null]);
  expect(series.diskGb).toEqual([60, null]);
  expect(series.rxKb).toEqual([2, null]);
  expect(series.txKb).toEqual([1, null]);
  expect(series.cpu).toEqual([10, null]);
  expect(series.temp).toEqual([50, null]);
  expect(series.hasTemp).toBe(true);
});

it('series from points reports no temperature when every value is null', () => {
  const body = { points: [{ ...BODY.points[0], temp: null }] };
  expect(seriesFromPoints(parsePoints(body)).hasTemp).toBe(false);
});

it('parse points rejects an unexpected body', () => {
  expect(() => parsePoints({ nope: true })).toThrow('series-from-points');
});
