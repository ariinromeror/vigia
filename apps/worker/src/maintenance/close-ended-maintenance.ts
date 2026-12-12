import { and, eq, isNull, lte } from 'drizzle-orm';
import { closeTimelinePeriod, maintenanceWindows } from '@vigia/db';
import type { Db } from '@vigia/db';

/** Closes the windows whose time ran out (and their timeline periods) at their planned end. */
export async function closeEndedMaintenance(db: Db, serverId: string, now: Date): Promise<void> {
  const ended = await db
    .select()
    .from(maintenanceWindows)
    .where(
      and(
        eq(maintenanceWindows.serverId, serverId),
        isNull(maintenanceWindows.endedAt),
        lte(maintenanceWindows.endsAt, now),
      ),
    );
  for (const w of ended) {
    await db.update(maintenanceWindows).set({ endedAt: w.endsAt }).where(eq(maintenanceWindows.id, w.id));
    await closeTimelinePeriod(db, { serverId, kind: 'maintenance', refId: w.id, endedAt: w.endsAt });
  }
}
