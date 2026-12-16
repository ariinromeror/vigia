import { describe, expect, it } from 'vitest';
import { isPanelContainer } from './panel-containers.ts';

describe('isPanelContainer', () => {
  it.each([
    'vigia-api',
    'vigia-api-1',
    'vigia_db_1',
    'vigia-worker-1',
    'vigia-gatekeeper-1',
    'vigia-caddy-1',
    'caddy',
    'VIGIA-DB-1',
  ])('%s is a piece of the panel', (name) => {
    expect(isPanelContainer(name)).toBe(true);
  });

  it.each([
    'vigia-sample-app-1',
    'vigia-traffic-sim-run-ab12',
    'vigia-api-docs',
    'my-vigia-api',
    'caddy2',
    'db',
    '',
  ])('"%s" is not a piece of the panel', (name) => {
    expect(isPanelContainer(name)).toBe(false);
  });
});
