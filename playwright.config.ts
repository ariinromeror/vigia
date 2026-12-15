import { defineConfig } from '@playwright/test';
import {
  E2E_MASTER_KEY,
  E2E_PASSWORD,
  E2E_PORT,
  E2E_SETUP_CODE,
  E2E_SETUP_PORT,
  E2E_TAILNET_IP,
  E2E_TOTP_SECRET,
  E2E_USERNAME,
} from './e2e/support/credentials.ts';

export default defineConfig({
  testDir: 'e2e',
  testIgnore: 'demo/**', // the public-demo specs run with playwright.demo.config.ts
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${String(E2E_PORT)}`,
    viewport: { width: 375, height: 812 },
    locale: 'es-ES',
    colorScheme: 'light',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', testIgnore: ['setup.spec.ts', 'demo/**'], use: { browserName: 'chromium' } },
    {
      name: 'setup',
      testMatch: 'setup.spec.ts',
      use: {
        browserName: 'chromium',
        baseURL: `http://localhost:${String(E2E_SETUP_PORT)}`,
        extraHTTPHeaders: { 'x-forwarded-for': E2E_TAILNET_IP },
      },
    },
  ],
  webServer: [
    {
    command: 'pnpm --filter @vigia/api start:e2e',
    url: `http://localhost:${String(E2E_PORT)}/api/health`,
    reuseExistingServer: false,
    env: {
      PORT: String(E2E_PORT),
      VIGIA_DOMAIN: 'panel.example.test',
      VIGIA_MASTER_KEY: E2E_MASTER_KEY,
      SESSION_COOKIE_NAME: 'vigia_session',
      E2E_USERNAME,
      E2E_PASSWORD,
      E2E_TOTP_SECRET,
    },
  },
    {
      command: 'pnpm --filter @vigia/api start:e2e-setup',
      url: `http://localhost:${String(E2E_SETUP_PORT)}/api/health`,
      reuseExistingServer: false,
      env: {
        PORT: String(E2E_SETUP_PORT),
        VIGIA_DOMAIN: 'panel.example.test',
        VIGIA_MASTER_KEY: E2E_MASTER_KEY,
        SESSION_COOKIE_NAME: 'vigia_session',
        TRUST_PROXY: '127.0.0.1',
        E2E_SETUP_CODE,
      },
    },
  ],
});
