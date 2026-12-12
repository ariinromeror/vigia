import { afterEach, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { closeCurrent, setup, T0 } from '../alerts/test-fixture.ts';
import { writeAudit } from './write-audit.ts';

afterEach(closeCurrent);

// Drizzle wraps the database error: the trigger text is on `cause`.
const hasAppendOnlyCause = (e: unknown) => e instanceof Error && String(e.cause).includes('append-only');

async function withOneRow() {
  const { d, serverId } = await setup();
  await writeAudit(d, serverId, { actor: 'arin', event: 'logout', target: null, detail: {}, device: null, result: 'ok' }, T0);
  return d;
}

describe('audit_log append-only trigger', () => {
  it('update on audit_log fails', async () => {
    const d = await withOneRow();
    await expect(d.execute(sql`UPDATE audit_log SET actor = 'x'`)).rejects.toSatisfy(hasAppendOnlyCause);
  });
  it('delete on audit_log fails', async () => {
    const d = await withOneRow();
    await expect(d.execute(sql`DELETE FROM audit_log`)).rejects.toSatisfy(hasAppendOnlyCause);
  });
  it('truncate on audit_log fails', async () => {
    const d = await withOneRow();
    await expect(d.execute(sql`TRUNCATE audit_log`)).rejects.toSatisfy(hasAppendOnlyCause);
  });
});
