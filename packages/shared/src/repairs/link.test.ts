import { describe, expect, it } from 'vitest';
import { VIGIA_REPO, repairCommand, repairLink } from './link.ts';

const ID = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';

describe('repairCommand', () => {
  it('is the slash command for one problem or for the week', () => {
    expect(repairCommand({ problemId: ID })).toBe(`/reparar problema ${ID}`);
    expect(repairCommand('week')).toBe('/reparar semana');
  });

  it('refuses a problem id that is not a UUID', () => {
    for (const bad of ['', 'abc', `${ID} /reparar semana`, `${ID}\n`, '../../x']) {
      expect(() => repairCommand({ problemId: bad })).toThrow(/REPAIR_LINK_BAD_ID/);
    }
  });
});

describe('repairLink', () => {
  const query = (link: string) => new URL(link).searchParams;

  it('carries only the problem number, never a log: the decoded text is exactly the command', () => {
    const link = repairLink({ problemId: ID }, 'someone/my-shop');
    expect(link.startsWith('claude-cli://open?')).toBe(true);
    expect(query(link).get('q')).toBe(`/reparar problema ${ID}`);
    expect(query(link).get('repo')).toBe('someone/my-shop');
    expect(decodeURIComponent(link.split('q=')[1] ?? '')).toBe(`/reparar problema ${ID}`);
  });

  it('opens the week review', () => {
    expect(query(repairLink('week', null)).get('q')).toBe('/reparar semana');
  });

  it('falls back to the Vigía repository without a repo', () => {
    expect(query(repairLink({ problemId: ID }, null)).get('repo')).toBe(VIGIA_REPO);
  });

  it('falls back to the Vigía repository for a strange repo', () => {
    for (const odd of ['', 'x', 'a/b/c', 'https://github.com/a/b', 'a/b&q=/reparar semana', 'a b/c', '/b', 'a/']) {
      expect(query(repairLink({ problemId: ID }, odd)).get('repo')).toBe(VIGIA_REPO);
    }
  });

  it('never lets a repo add a second q', () => {
    const link = repairLink({ problemId: ID }, 'a/b&q=evil');
    expect(query(link).getAll('q')).toEqual([`/reparar problema ${ID}`]);
  });
});
