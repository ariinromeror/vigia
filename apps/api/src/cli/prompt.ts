import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

export class PromptError extends Error {
  override name = 'PromptError';
}

export interface Prompt {
  ask(question: string): Promise<string>;
  askHidden(question: string): Promise<string>;
}

export function createTerminalPrompt(
  input: NodeJS.ReadStream = process.stdin,
  output: NodeJS.WriteStream = process.stdout,
): Prompt & { close(): void } {
  let muted = false;
  const sink = new Writable({
    write(chunk: Buffer, _encoding, done) {
      if (!muted) output.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input, output: sink, terminal: input.isTTY });
  // One iterator for the whole session: it buffers lines, so piped input works.
  const lines = rl[Symbol.asyncIterator]();

  async function nextLine(): Promise<string> {
    const next = await lines.next();
    if (next.done === true) throw new PromptError('prompt: input ended before an answer');
    return next.value;
  }

  return {
    async ask(question) {
      output.write(question);
      return nextLine();
    },
    async askHidden(question) {
      output.write(question);
      muted = true;
      try {
        return await nextLine();
      } finally {
        muted = false;
        output.write('\n');
      }
    },
    close() {
      rl.close();
    },
  };
}
