import { defineConfig } from '@playwright/test';
import {
  E2E_MASTER_KEY,
  E2E_PASSWORD,
  E2E_PORT,
  E2E_TOTP_SECRET,
  E2E_USERNAME,
} from './e2e/support/credentials.ts';

export default defineConfig({
  testDir: 'e2e',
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
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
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
});
