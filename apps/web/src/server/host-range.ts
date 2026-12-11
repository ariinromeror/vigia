export const HOST_RANGES = ['1h', '24h', '7d', '30d', '1y'] as const;
export type HostRange = (typeof HOST_RANGES)[number];
export const DEFAULT_RANGE: HostRange = '24h';

export function isHostRange(value: string): value is HostRange {
  return (HOST_RANGES as readonly string[]).includes(value);
}
