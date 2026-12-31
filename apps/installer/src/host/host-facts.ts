/** What the host wrapper measured. A fact that is missing or odd counts as bad. */
export interface HostFacts {
  firewall: boolean;
  disk: boolean;
  freeGb: number;
}

export function readHostFacts(env: NodeJS.ProcessEnv): HostFacts {
  const freeGb = env.VIGIA_HOST_FREE_GB ?? '';
  return {
    firewall: env.VIGIA_HOST_FIREWALL === 'ok',
    disk: env.VIGIA_HOST_DISK === 'ok',
    freeGb: /^\d{1,7}$/.test(freeGb) ? Number(freeGb) : 0,
  };
}
