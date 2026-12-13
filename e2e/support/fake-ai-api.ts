import type { Page } from '@playwright/test';

const json = (body: unknown) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

export const SIMPLE_TEXT = 'nube está preparando vistas previas de muchas fotos a la vez.';

/** Fake AI calls: one saved Groq key (last 4 only), settings, and a ready explanation. Register after the other fakes. */
export async function fakeAiApi(page: Page): Promise<void> {
  await page.route('**/api/settings/connections', (route) =>
    route.fulfill(json([{ provider: 'groq', last4: '4f2a', updatedAt: '2026-12-13T10:00:00.000Z' }])),
  );
  await page.route('**/api/settings/ai', (route) =>
    route.fulfill(
      json({
        language: 'es',
        summary: true,
        latest: { day: '2026-12-13', text: 'Noche tranquila: un solo aviso de memoria.', provider: 'groq' },
      }),
    ),
  );
  await page.route('**/api/problems/*/explanation**', (route) =>
    route.fulfill(
      json({
        status: 'ready',
        explanation: {
          simple: SIMPLE_TEXT,
          technical: 'Causa probable: cron.php genera vistas previas con Imagick.',
          confidence: 'medium',
          lang: 'es',
          provider: 'groq',
          model: 'test',
        },
      }),
    ),
  );
}
