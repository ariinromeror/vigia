/** Short, safe name of the device behind a user-agent. Never the full user-agent text. */
export function deviceLabel(userAgent: string | null | undefined): string {
  const ua = userAgent ?? '';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/Linux/i.test(ua) && !/Android/i.test(ua)) return 'Linux';
  return 'otro';
}
