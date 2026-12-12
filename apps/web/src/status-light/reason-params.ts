import type { ReasonCode, TrafficLightReason } from '@vigia/shared';

/** Reasons whose phrase mentions a time and therefore has a "-nosince" variant. */
const HAS_NOSINCE: readonly ReasonCode[] = [
  'gatekeeper-silent',
  'check-down',
  'app-stopped',
  'app-unhealthy',
  'internet-down',
];

/** ISO date-time as HH:MM in the browser time zone; undefined if missing or invalid. */
export function formatSince(iso: string | null | undefined): string | undefined {
  if (!iso) return undefined;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return undefined;
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** The time a reason refers to. gatekeeper-silent falls back to the last known measurement. */
function sinceOf(reason: TrafficLightReason, lastKnownAt: string | null): string | undefined {
  const own = formatSince(reason.since);
  if (own || reason.code !== 'gatekeeper-silent') return own;
  return formatSince(lastKnownAt);
}

/** i18n key and parameters for one reason's phrase. */
export function reasonText(
  reason: TrafficLightReason,
  lastKnownAt: string | null,
): { key: string; params: Record<string, string | number> } {
  const since = sinceOf(reason, lastKnownAt);
  const base = `trafficLight.reason.${reason.code}`;
  const key = !since && HAS_NOSINCE.includes(reason.code) ? `${base}-nosince` : base;
  if (reason.code === 'maintenance') return maintenanceText(reason);
  return {
    key,
    params: {
      subject: reason.subject ?? '',
      value: reason.value === undefined ? '' : Math.round(reason.value),
      since: since ?? '',
    },
  };
}

/** Maintenance names its end time and its scope; `all` has its own phrase ("the whole server"). */
function maintenanceText(reason: TrafficLightReason): { key: string; params: Record<string, string> } {
  const scope = reason.subject ?? 'all';
  const base = 'trafficLight.reason.maintenance';
  return {
    key: scope === 'all' ? `${base}-all` : base,
    params: { scope, until: formatSince(reason.until) ?? '' },
  };
}
