import { and, eq, gt, isNull, lte } from 'drizzle-orm';
import type { MaintenanceWindow } from '@vigia/shared';
import type { Db } from '../client.ts';
import { maintenanceWindows } from '../schema/alerts.ts';

/** Windows that are open (not ended early) and cover `now`. */
export async function activeMaintenance(
  db: Db,
  serverId: string,
  now: Date,
): Promise<MaintenanceWindow[]> {
  const rows = await db
    .select()
    .from(maintenanceWindows)
    .where(
      and(
        eq(maintenanceWindows.serverId, serverId),
        isNull(maintenanceWindows.endedAt),
        lte(maintenanceWindows.startsAt, now),
        gt(maintenanceWindows.endsAt, now),
      ),
    );
  return rows.map((r) => ({
    id: r.id,
    scope: r.scope,
    startsAt: r.startsAt.toISOString(),
    endsAt: r.endsAt.toISOString(),
    endedAt: null,
  }));
}
