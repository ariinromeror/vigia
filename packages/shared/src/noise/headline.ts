const TRACEBACK_HEAD = 'Traceback (most recent call last):';

/** The line that names the error: the first one, or the last one of a Python traceback. */
export function headline(message: string): string {
  const lines = message.split('\n');
  if ((lines[0] ?? '').trim() === TRACEBACK_HEAD) {
    const last = lines.filter((l) => l.trim() !== '').at(-1);
    return (last ?? lines[0] ?? '').trim();
  }
  return (lines[0] ?? '').trim();
}
