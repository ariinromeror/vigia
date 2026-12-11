const GB = 1024 ** 3;

/** Bytes as gigabytes with one decimal: "3,8" in Spanish, "3.8" in English. No unit. */
export function formatGb(bytes: number, language: string): string {
  return new Intl.NumberFormat(language, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(bytes / GB);
}
