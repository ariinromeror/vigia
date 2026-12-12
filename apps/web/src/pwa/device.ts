/** Small facts about the phone or browser that the push code needs. */

export function isIphone(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent);
}

/** True when Vigía was opened from the home screen icon (not a browser tab). */
export function isStandalone(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia('(display-mode: standalone)').matches;
}

/** Short device name stored with a subscription, so Arin can tell phones apart. */
export function deviceLabel(): string {
  const agent = navigator.userAgent;
  if (isIphone()) return 'iPhone';
  if (/Edg\//.test(agent)) return 'Edge';
  if (/Firefox\//.test(agent)) return 'Firefox';
  if (/Chrome\//.test(agent)) return 'Chrome';
  if (/Safari\//.test(agent)) return 'Safari';
  return 'Browser';
}
