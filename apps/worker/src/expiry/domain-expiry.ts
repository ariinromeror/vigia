interface RdapEvent {
  eventAction?: string;
  eventDate?: string;
}

/** Whole days until the registrable domain (last two labels) expires, from RDAP; null if unknown. */
export async function domainDaysLeft(domain: string, fetchFn: typeof fetch, now: Date): Promise<number | null> {
  const registrable = domain.split('.').slice(-2).join('.');
  try {
    const res = await fetchFn(`https://rdap.org/domain/${registrable}`, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return null;
    const body = (await res.json()) as { events?: RdapEvent[] };
    const date = body.events?.find((e) => e.eventAction === 'expiration')?.eventDate;
    const end = date ? new Date(date).getTime() : Number.NaN;
    return Number.isNaN(end) ? null : Math.floor((end - now.getTime()) / 86_400_000);
  } catch {
    return null;
  }
}
