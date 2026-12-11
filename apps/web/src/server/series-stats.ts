type Values = readonly (number | null)[];

function present(values: Values): number[] {
  return values.filter((value): value is number => value !== null);
}

/** Largest value, or null when the series has none. */
export function maxOf(values: Values): number | null {
  const list = present(values);
  return list.length === 0 ? null : Math.max(...list);
}

/** Average of the values that exist, or null when the series has none. */
export function avgOf(values: Values): number | null {
  const list = present(values);
  return list.length === 0 ? null : list.reduce((sum, value) => sum + value, 0) / list.length;
}
