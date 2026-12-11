const MB = 1024 ** 2;
const GB = 1024 ** 3;

/** Bytes as "612 MB" or "1,1 GB" (decimal comma in Spanish). */
export function formatMemory(bytes: number, language: string): string {
  if (bytes >= GB) {
    const gb = new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(bytes / GB);
    return `${gb} GB`;
  }
  return `${String(Math.round(bytes / MB))} MB`;
}
