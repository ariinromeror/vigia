import { describe, expect, it } from 'vitest';
import { type DockerImage, planFreeSpace } from './free-space-plan.ts';

const PREFIX = 'ghcr.io/ariinromeror/vigia-';
const img = (id: string, tags: string[], size = 100, digests: string[] = []): DockerImage => ({
  Id: `sha256:${id}`, RepoTags: tags, RepoDigests: digests, Size: size,
});
const ids = (plan: ReturnType<typeof planFreeSpace>): string[] => plan.images.map((i) => i.id.replace('sha256:', ''));
const done = { refs: [] as string[], complete: true };

describe('planFreeSpace', () => {
  it('offers an image nothing uses and adds up its size', () => {
    const plan = planFreeSpace([img('a', ['old:1'], 300), img('b', ['old:2'], 50)], [], done);
    expect(ids(plan)).toEqual(['a', 'b']);
    expect(plan.totalBytes).toBe(350);
    expect(plan.images[0]).toEqual({ id: 'sha256:a', tags: ['old:1'], sizeBytes: 300 });
  });

  it('keeps every image of the previous release', () => {
    const images = [
      img('cur-api', [`${PREFIX}api:v2`]), img('cur-backup', [`${PREFIX}backup:v2`]),
      img('prev-api', [`${PREFIX}api:v1`]), img('prev-backup', [`${PREFIX}backup:v1`]), img('prev-restore', [`${PREFIX}restore-db:v1`]),
      img('ancient', [`${PREFIX}api:v0`]),
    ];
    const refs = [`${PREFIX}api:v2`, `${PREFIX}backup:v2`, `${PREFIX}api:v1`, `${PREFIX}backup:v1`, `${PREFIX}restore-db:v1`];
    expect(ids(planFreeSpace(images, [], { refs, complete: true }))).toEqual(['ancient']);
  });

  it('keeps an image that a stopped container still uses', () => {
    const plan = planFreeSpace([img('a', ['shop:1']), img('b', ['shop:0'])], [{ ImageID: 'sha256:a' }], done);
    expect(ids(plan)).toEqual(['b']);
  });

  it('matches a reference pinned by digest, with or without a tag', () => {
    const images = [img('a', [], 10, ['ghcr.io/x/vigia-api@sha256:aaa']), img('b', ['ghcr.io/x/vigia-web:v2'], 10, ['ghcr.io/x/vigia-web@sha256:bbb']), img('c', [], 10, ['ghcr.io/x/vigia-db@sha256:ccc'])];
    const refs = ['ghcr.io/x/vigia-api@sha256:aaa', 'ghcr.io/x/vigia-web:v2@sha256:bbb'];
    expect(ids(planFreeSpace(images, [], { refs, complete: true }))).toEqual(['c']);
  });

  it('reads a reference with no tag as :latest', () => {
    const plan = planFreeSpace([img('a', ['postgres:latest']), img('b', ['postgres:16'])], [], { refs: ['postgres'], complete: true });
    expect(ids(plan)).toEqual(['b']);
  });

  it('protects every Vigia image when the list is not complete', () => {
    const images = [img('a', [`${PREFIX}api:v0`]), img('b', [], 1, [`${PREFIX}web@sha256:bbb`]), img('c', ['other:1'])];
    expect(ids(planFreeSpace(images, [], { refs: [], complete: false }))).toEqual(['c']);
  });

  it('copes with images that have no tags or digests (null from Docker)', () => {
    const plan = planFreeSpace([{ Id: 'sha256:z', RepoTags: null, RepoDigests: null, Size: 5 }], [], done);
    expect(plan.images).toEqual([{ id: 'sha256:z', tags: [], sizeBytes: 5 }]);
  });

  it('does not count the <none> placeholder as a tag', () => {
    expect(planFreeSpace([img('z', ['<none>:<none>'], 5)], [], done).images[0]?.tags).toEqual([]);
  });

  it('offers nothing when everything is in use', () => {
    const plan = planFreeSpace([img('a', ['x:1'])], [], { refs: ['x:1'], complete: true });
    expect(plan).toEqual({ images: [], totalBytes: 0 });
  });
});
