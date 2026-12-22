import { expect, test } from '@playwright/test';

const IMAGE = 'https://vigia.mimbri.com/share.png';
const LINKS = ['/', '/?lang=en', '/problems/00000000-0000-4000-8000-000000000001'];

// A preview robot runs no JavaScript: the tags must be in the page as served, whatever link was pasted.
test('any pasted link shows the same preview', async ({ request }, info) => {
  test.skip(info.project.name !== 'desktop-es', 'the served page is the same in every project');

  for (const link of LINKS) {
    const response = await request.get(link);
    expect(response.status(), link).toBe(200);
    const image = /<meta property="og:image" content="([^"]+)"/.exec(await response.text())?.[1];
    expect(image, link).toBe(IMAGE);
  }

  const image = await request.get('/share.png');
  expect(image.status()).toBe(200);
  expect(image.headers()['content-type']).toBe('image/png');
});
