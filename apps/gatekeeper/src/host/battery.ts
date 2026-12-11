import { listOptional, readOptional, readOptionalNumber } from './read-file.ts';

export interface BatteryReading {
  levelPct: number;
  pluggedIn: boolean;
  healthPct: number | null;
}

async function health(dir: string): Promise<number | null> {
  for (const kind of ['energy', 'charge']) {
    const full = await readOptionalNumber(`${dir}/${kind}_full`);
    const design = await readOptionalNumber(`${dir}/${kind}_full_design`);
    if (full !== null && design !== null && design > 0) return (full / design) * 100;
  }
  return null;
}

async function isPluggedIn(base: string, supplies: string[], status: string | null): Promise<boolean> {
  const adapters = supplies.filter((n) => n.startsWith('AC'));
  if (adapters.length === 0) return status?.trim() !== 'Discharging';
  const online = await Promise.all(adapters.map((a) => readOptional(`${base}/${a}/online`)));
  return online.some((v) => v?.trim() === '1');
}

/** First BAT* power supply, or null when there is none or its level is unreadable. */
export async function readBattery(sysDir: string): Promise<BatteryReading | null> {
  const base = `${sysDir}/class/power_supply`;
  const supplies = await listOptional(base);
  const battery = supplies.find((n) => n.startsWith('BAT'));
  if (battery === undefined) return null;
  const dir = `${base}/${battery}`;
  const levelPct = await readOptionalNumber(`${dir}/capacity`);
  if (levelPct === null) return null;
  const status = await readOptional(`${dir}/status`);
  return { levelPct, pluggedIn: await isPluggedIn(base, supplies, status), healthPct: await health(dir) };
}
