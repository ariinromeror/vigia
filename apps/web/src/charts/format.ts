/** Formats a chart value: integers stay whole, others get one decimal. Null shows a dash. */
export function formatValue(value: number | null | undefined, unit: string): string {
  if (value === null || value === undefined) return '–';
  const text = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return unit === '' ? text : `${text} ${unit}`;
}

/** HH:MM from epoch seconds, in the browser time zone. */
export function formatClock(epochSeconds: number): string {
  const date = new Date(epochSeconds * 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(date.getHours())}:${two(date.getMinutes())}`;
}
