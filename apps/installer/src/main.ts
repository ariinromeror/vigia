import { getTrustedRoot } from '@sigstore/tuf';
import { toTrustMaterial } from '@sigstore/verify';
import { answerLine, refusal } from './answer.ts';
import { createDeliveryCheck } from './attestation/check-delivery.ts';
import { PATHS } from './config/paths.ts';
import { readProgramsConf } from './config/programs-conf.ts';
import { readHostFacts } from './host/host-facts.ts';
import { createRegistryClient } from './registry/registry-client.ts';
import { MAX_REQUEST_BYTES } from './request/request-schema.ts';
import { runJob } from './run-job.ts';

export { PATHS };

// The only place the container can write besides its state.
const loadTrust = async () => toTrustMaterial(await getTrustedRoot({ cachePath: '/tmp/tuf' }));

/** Reads until the end, or until it is already clear that the request is too large. */
export async function readRequestBytes(input: AsyncIterable<Buffer>): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of input) {
    chunks.push(chunk);
    size += chunk.length;
    if (size > MAX_REQUEST_BYTES) break;
  }
  return Buffer.concat(chunks);
}

export async function main(input: AsyncIterable<Buffer>, env: NodeJS.ProcessEnv, paths = PATHS): Promise<string> {
  try {
    const answer = await runJob(await readRequestBytes(input), {
      now: Date.now,
      conf: () => readProgramsConf(paths.conf),
      facts: readHostFacts(env),
      keyPath: paths.key,
      statePath: paths.state,
      checkDelivery: createDeliveryCheck({ client: createRegistryClient(), loadTrust }),
    });
    return answerLine(answer);
  } catch (error) {
    return answerLine(refusal(error));
  }
}

/** After a refusal for slowness, requests nobody waits for would keep the process alive for minutes. */
export function finish(line: string, out: { write: (line: string, written: () => void) => void }, exit: () => void): void {
  out.write(line, exit);
}

if (import.meta.main) finish(await main(process.stdin, process.env), process.stdout, () => process.exit(0));
