import { describe, expect, it } from 'vitest';
import { dockerFixture } from '../test/docker-fake.ts';
import type { InspectResult } from './app-info.ts';
import { isPanelPiece } from './panel-guard.ts';

const compose = (project: string, service: string) => ({
  'com.docker.compose.project': project,
  'com.docker.compose.service': service,
});

describe('isPanelPiece', () => {
  it('a piece is known by its name when it has no labels', () => {
    expect(isPanelPiece({ Name: '/vigia-db-1', Config: { Labels: null } })).toBe(true);
    expect(isPanelPiece({ Name: '/caddy' })).toBe(true);
  });

  it('a piece with another name is known by its Compose labels', () => {
    expect(isPanelPiece({ Name: '/renamed', Config: { Labels: compose('vigia', 'db') } })).toBe(true);
  });

  it('the sample app of the same project is not a piece', () => {
    expect(isPanelPiece(dockerFixture('inspect-sample-app.json') as InspectResult)).toBe(false);
  });

  it('a db service of another project is not a piece', () => {
    expect(isPanelPiece({ Name: '/shop-db-1', Config: { Labels: compose('shop', 'db') } })).toBe(false);
  });

  it('a caddy of another project is not a piece', () => {
    expect(isPanelPiece({ Name: '/caddy', Config: { Labels: compose('shop', 'caddy') } })).toBe(false);
  });

  it('a container without name or labels is not a piece', () => {
    expect(isPanelPiece({})).toBe(false);
  });
});
