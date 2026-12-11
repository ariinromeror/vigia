import type { HostStatus } from '@vigia/shared';
import { type CpuSample, cpuPct, readCpuSample } from './cpu.ts';
import { readBattery } from './battery.ts';
import { readDisk } from './disk.ts';
import { readMemory } from './memory.ts';
import { type NetSample, netRates, readNetSample } from './network.ts';
import { readSmart } from './smart.ts';
import { readTemperature } from './thermal.ts';
import { readLoad, readUptime } from './uptime-load.ts';

export interface HostPaths {
  proc: string;
  sys: string;
  root: string;
  smartFile: string;
}

export interface HostReading {
  status: HostStatus;
  cpu: CpuSample;
  net: NetSample;
}

/** Reads every measure of the host. Required ones throw GK_HOST_READ; optional ones become null. */
export async function readHostStatus(
  paths: HostPaths,
  prev: CpuSample | null,
  now: Date,
  prevNet: NetSample | null = null,
): Promise<HostReading> {
  const [cpu, memory, disk, load, uptimeS, net, tempC, battery, smart] = await Promise.all([
    readCpuSample(paths.proc),
    readMemory(paths.proc),
    readDisk(paths.root),
    readLoad(paths.proc),
    readUptime(paths.proc),
    readNetSample(paths.sys, now.getTime()),
    readTemperature(paths.sys),
    readBattery(paths.sys),
    readSmart(paths.smartFile, now),
  ]);
  const status: HostStatus = {
    at: now.toISOString(),
    cpuPct: cpuPct(prev, cpu),
    ...memory,
    ...disk,
    ...load,
    ...netRates(prevNet, net),
    uptimeS,
    tempC,
    battery,
    smart,
  };
  return { status, cpu, net };
}
