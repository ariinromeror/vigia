import { DEFAULT_APP_CARD } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { dockerFixture } from '../test/docker-fake.ts';
import { appInfoFromInspect, type InspectResult } from './app-info.ts';

const fixture = (name: string): InspectResult => dockerFixture(name) as InspectResult;

describe('appInfoFromInspect card', () => {
  it('the card comes from the labels', () => {
    expect(appInfoFromInspect(fixture('inspect-sample-app.json')).card).toEqual({
      ...DEFAULT_APP_CARD,
      kind: 'test',
      group: 'Vigía',
      name: 'Sample app',
    });
  });

  it('a panel piece is panel whatever its labels say', () => {
    const inspect = fixture('inspect-vigia-db.json');
    const labels = { ...inspect.Config?.Labels, 'vigia.kind': 'test' };
    const app = appInfoFromInspect({ ...inspect, Config: { ...inspect.Config, Labels: labels } });
    expect(app.card.kind).toBe('panel');
    expect(app.manageable).toBe(false);
  });

  it('a stranger saying panel stays a stranger', () => {
    const app = appInfoFromInspect({
      Name: '/shop-web-1',
      Config: {
        Labels: {
          'com.docker.compose.project': 'shop',
          'vigia.kind': 'panel',
          'vigia.manageable': 'true',
        },
      },
    });
    expect(app.card.kind).toBe('panel');
    expect(app.manageable).toBe(true);
  });

  it('a container without labels gets the default card', () => {
    expect(appInfoFromInspect({ Name: '/thing' }).card).toEqual(DEFAULT_APP_CARD);
  });
});
