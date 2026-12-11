export interface HostPoint {
  /** Epoch seconds. */
  t: number;
  cpu: number | null;
  mem: number | null;
  disk: number | null;
  temp: number | null;
  load1: number | null;
  rx: number | null;
  tx: number | null;
}

export interface HostSeries {
  times: number[];
  cpu: (number | null)[];
  memGb: (number | null)[];
  diskGb: (number | null)[];
  rxKb: (number | null)[];
  txKb: (number | null)[];
  load1: (number | null)[];
  temp: (number | null)[];
  hasTemp: boolean;
}

const GB = 1024 ** 3;
const KB = 1024;

const num = (value: unknown): number | null => (typeof value === 'number' ? value : null);
const scale = (value: number | null, by: number): number | null =>
  value === null ? null : value / by;

/** Validates the body of GET /api/metrics/host and turns the points into numbers. */
export function parsePoints(body: unknown): HostPoint[] {
  const points = (body as { points?: Record<string, unknown>[] } | undefined)?.points;
  if (!Array.isArray(points)) throw new Error('series-from-points: unexpected response shape');
  return points
    .filter((point) => typeof point.t === 'string')
    .map((point) => ({
      t: Date.parse(point.t as string) / 1000,
      cpu: num(point.cpu),
      mem: num(point.mem),
      disk: num(point.disk),
      temp: num(point.temp),
      load1: num(point.load1),
      rx: num(point.rx),
      tx: num(point.tx),
    }));
}

/** One array per chart line: bytes become GB, bytes/s become KB/s, nulls stay null. */
export function seriesFromPoints(points: HostPoint[]): HostSeries {
  const temp = points.map((point) => point.temp);
  return {
    times: points.map((point) => point.t),
    cpu: points.map((point) => point.cpu),
    memGb: points.map((point) => scale(point.mem, GB)),
    diskGb: points.map((point) => scale(point.disk, GB)),
    rxKb: points.map((point) => scale(point.rx, KB)),
    txKb: points.map((point) => scale(point.tx, KB)),
    load1: points.map((point) => point.load1),
    temp,
    hasTemp: temp.some((value) => value !== null),
  };
}
