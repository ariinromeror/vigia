import { listOptional, readOptional, readOptionalNumber } from './read-file.ts';

async function maxMilliDegrees(paths: string[]): Promise<number | null> {
  const values = (await Promise.all(paths.map((p) => readOptionalNumber(p)))).filter((v) => v !== null);
  return values.length === 0 ? null : Math.max(...values) / 1000;
}

async function coretempInputs(sysDir: string): Promise<string[]> {
  const base = `${sysDir}/class/hwmon`;
  const inputs: string[] = [];
  for (const hwmon of await listOptional(base)) {
    if ((await readOptional(`${base}/${hwmon}/name`))?.trim() !== 'coretemp') continue;
    const files = await listOptional(`${base}/${hwmon}`);
    inputs.push(...files.filter((f) => /^temp\d+_input$/.test(f)).map((f) => `${base}/${hwmon}/${f}`));
  }
  return inputs;
}

/** Hottest coretemp input in degrees; else the hottest thermal zone; else null. */
export async function readTemperature(sysDir: string): Promise<number | null> {
  const core = await maxMilliDegrees(await coretempInputs(sysDir));
  if (core !== null) return core;
  const base = `${sysDir}/class/thermal`;
  const zones = (await listOptional(base)).filter((n) => n.startsWith('thermal_zone'));
  return maxMilliDegrees(zones.map((z) => `${base}/${z}/temp`));
}
