import type { HostStatus } from '@vigia/shared';
import type { CpuSample } from './cpu.ts';
import { type HostPaths, readHostStatus } from './host-status.ts';
import type { NetSample } from './network.ts';

export interface HostSampler {
  sample(): Promise<HostStatus>;
}

/** Keeps the previous cpu and network samples so each call can compute rates. */
export function createHostSampler(paths: HostPaths, clock: () => Date = () => new Date()): HostSampler {
  let prevCpu: CpuSample | null = null;
  let prevNet: NetSample | null = null;
  return {
    async sample() {
      const { status, cpu, net } = await readHostStatus(paths, prevCpu, clock(), prevNet);
      prevCpu = cpu;
      prevNet = net;
      return status;
    },
  };
}
