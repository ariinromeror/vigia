export const STARTUP_BEFORE_MS = 5 * 60_000;
export const STARTUP_AFTER_MS = 5 * 60_000;

/** The two moments whose noise is expected: the server boot and the start of Vigía. */
export interface StartupAnchors {
  bootAt: Date;
  vigiaStartAt: Date;
}

/** Anchors far in the past: no window. Test default. */
export const NO_STARTUP: StartupAnchors = { bootAt: new Date(0), vigiaStartAt: new Date(0) };

/** Boot = now - host uptime (os.uptime() inside a container is the host's); Vigía start = now. */
export function startupAnchorsNow(nowMs: number, uptimeS: number): StartupAnchors {
  return { bootAt: new Date(nowMs - uptimeS * 1000), vigiaStartAt: new Date(nowMs) };
}

/** True from 5 min before to 5 min after either anchor, both ends included. */
export function inStartupWindow(anchors: StartupAnchors, at: Date): boolean {
  return [anchors.bootAt, anchors.vigiaStartAt].some((anchor) => {
    const delta = at.getTime() - anchor.getTime();
    return delta >= -STARTUP_BEFORE_MS && delta <= STARTUP_AFTER_MS;
  });
}
