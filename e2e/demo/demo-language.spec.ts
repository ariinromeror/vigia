import { expect, test } from '@playwright/test';
import { DEMO_PROBLEM_IDS } from '../../apps/web/src/demo/data/problem-ids.ts';
import { DEMO_TEXTS, type DemoTexts } from '../../apps/web/src/demo/data/texts.ts';
import { languageOf, text } from './support/demo-texts.ts';

const [MEMORY_ID, OOM_ID, , , , , , MUTED_ID] = DEMO_PROBLEM_IDS;

/** Every invented sentence of one language. The group names are left out: they are single common words. */
const sentences = (texts: DemoTexts): string[] => [
  ...Object.values(texts.problemTitle),
  texts.muteReason,
  texts.proposedRuleReason,
  texts.noteBody,
  texts.proposalReason,
  ...['nube', 'blog', 'sample-app'].map(texts.restartSummary),
  texts.wholeServer,
];

/** Each screen with something of its own that must be there, so the check never reads an empty page. */
const SCREENS: { path: string; proof: (texts: DemoTexts) => string }[] = [
  { path: '/problems', proof: (t) => t.problemTitle[MEMORY_ID] ?? '' },
  { path: '/repairs', proof: (t) => t.proposalReason },
  { path: '/timeline', proof: (t) => t.problemTitle[MEMORY_ID] ?? '' },
  { path: '/audit', proof: (t) => t.problemTitle[OOM_ID] ?? '' },
  { path: '/apps', proof: (t) => t.groups.home },
  { path: '/settings', proof: (t) => t.muteReason },
  { path: `/problems/${MUTED_ID}`, proof: (t) => t.muteReason },
];

test('no screen mixes the two languages', async ({ page }, info) => {
  const language = languageOf(info);
  const other = language === 'es' ? 'en' : 'es';
  for (const screen of SCREENS) {
    await page.goto(screen.path);
    const body = page.locator('body');
    await expect(body, screen.path).toContainText(screen.proof(DEMO_TEXTS[language]), { ignoreCase: true });
    const shown = (await body.innerText()).toLowerCase();
    const strays = sentences(DEMO_TEXTS[other]).filter((sentence) => shown.includes(sentence.toLowerCase()));
    expect(strays, screen.path).toEqual([]);
  }
});

test('changing the language changes the list without reloading', async ({ page }, info) => {
  test.skip(!['desktop-es', 'desktop-en'].includes(info.project.name), 'the switch is the same on every size');
  const language = languageOf(info);
  const other = language === 'es' ? 'en' : 'es';
  await page.goto('/problems');
  const first = page.locator('tbody tr a.row-link').first();
  await expect(first).toHaveText(DEMO_TEXTS[language].problemTitle[MEMORY_ID] ?? '');
  await page.evaluate(() => {
    document.body.dataset['samePage'] = 'yes';
  });

  const region = page.getByRole('region', { name: text(language, 'demo.regionLabel') });
  await region.getByRole('radio', { name: other === 'en' ? 'English' : 'Español' }).click();

  await expect(first).toHaveText(DEMO_TEXTS[other].problemTitle[MEMORY_ID] ?? '');
  await expect(page.locator('body')).toHaveAttribute('data-same-page', 'yes');
});
