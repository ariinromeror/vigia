import { expect, test } from '@playwright/test';
import { languageOf, text } from './support/demo-texts.ts';

test('the home number, the light and the list agree', async ({ page }, info) => {
  test.skip(!['mobile-es', 'desktop-en'].includes(info.project.name), 'one phone and one desktop run is enough');
  const language = languageOf(info);
  await page.goto('/');
  const light = text(language, 'trafficLight.reason.problems-open', { value: '3' });
  await expect(page.getByText(light)).toBeVisible();
  await page.goto('/problems');
  await page.getByLabel(text(language, 'problems.filters.status')).selectOption('open');
  await expect(page.getByRole('radio', { name: text(language, 'problems.scope.real') })).toBeChecked();
  await expect(page.locator('tbody tr a.row-link')).toHaveCount(3);
});
