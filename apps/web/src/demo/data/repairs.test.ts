import { describe, expect, it } from 'vitest';
import { demoProposals, demoRepairHistory, demoToRepair } from './repairs.ts';

const NOW = Date.UTC(2026, 11, 14, 10, 7, 13);

describe('demo repairs', () => {
  it('speak Spanish when no language is given', () => {
    expect(demoProposals(NOW)[0]?.reason).toMatch(/borra nada/);
    expect(demoToRepair(NOW)[0]?.problemTitle).toBe('La base de datos de tienda-demo responde lenta');
    expect(demoRepairHistory(NOW)[0]?.summary).toMatch(/^Reinicio de /);
  });

  it('speak English when asked', () => {
    expect(demoProposals(NOW, 'en')[0]?.reason).toMatch(/deletes nothing/);
    expect(demoToRepair(NOW, 'en')[0]?.problemTitle).toBe('The tienda-demo database is slow');
    expect(demoRepairHistory(NOW, 'en')[0]?.summary).toMatch(/^Restarted /);
  });
});
