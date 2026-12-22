/**
 * Connections each process may hold. Without a limit every pool opens up to 10, more than the
 * server allows: max_connections in infra/compose/docker-compose.yml, 3 of them superuser only.
 * `jobs` is pg-boss. `tool` is the default: backup, migrate and the commands run by hand.
 */
export const POOL_MAX = { api: 5, worker: 4, jobs: 3, tool: 2 } as const;
