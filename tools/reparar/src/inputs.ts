import { RepairCliError } from './errors.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** An id goes into a web address, so only a real id gets through. */
export function asId(value: string | undefined, what: string): string {
  if (value === undefined || !UUID_RE.test(value)) {
    throw new RepairCliError('REPAIR_CLI_BAD_INPUT', `${what} must be an id like 6f1d1c3a-5b0e-4a57-9d3e-0a1b2c3d4e5f`);
  }
  return value;
}

/** Long text always comes through the standard input, never as an argument. */
export async function stdinText(readStdin: () => Promise<string>, what: string): Promise<string> {
  const text = (await readStdin()).trim();
  if (text === '') throw new RepairCliError('REPAIR_CLI_BAD_INPUT', `${what} must come through the standard input and not be empty`);
  return text;
}

export function stdinJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new RepairCliError('REPAIR_CLI_BAD_INPUT', 'the standard input is not valid JSON');
  }
}
