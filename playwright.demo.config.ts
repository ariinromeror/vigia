import { defineConfig, type Project } from '@playwright/test';

// Public-demo e2e. Build first (pnpm --filter @vigia/web build:demo). With DEMO_URL set, the deployed site is tested instead.
const DEMO_URL = process.env['DEMO_URL'];
const LOCAL_URL = 'http://localhost:4174';

const MOBILE = { width: 375, height: 812 };
const DESKTOP = { width: 1280, height: 800 };

function project(name: string, viewport: { width: number; height: number }, locale: string): Project {
  return { name, use: { browserName: 'chromium', viewport, locale, colorScheme: 'light' } };
}

export default defineConfig({
  testDir: 'e2e/demo',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: { baseURL: DEMO_URL ?? LOCAL_URL, trace: 'retain-on-failure' },
  projects: [
    project('mobile-es', MOBILE, 'es-ES'),
    project('desktop-es', DESKTOP, 'es-ES'),
    project('mobile-en', MOBILE, 'en-US'),
    project('desktop-en', DESKTOP, 'en-US'),
  ],
  ...(DEMO_URL
    ? {}
    : {
        webServer: {
          command: 'pnpm --filter @vigia/web preview:demo',
          url: LOCAL_URL,
          reuseExistingServer: false,
        },
      }),
});
