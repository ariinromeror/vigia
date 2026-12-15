import type { BrowserContext, Page } from '@playwright/test';

export interface DemoSpy {
  foreignRequests: string[];
  apiRequests: string[];
  websockets: number;
  serviceWorkers: number;
  consoleProblems: string[];
  pageErrors: string[];
}

/** Starts listening before the first navigation. Records only what is needed to judge the page, never page text. */
export function spyOnPage(page: Page, context: BrowserContext, baseURL: string): DemoSpy {
  const spy: DemoSpy = { foreignRequests: [], apiRequests: [], websockets: 0, serviceWorkers: 0, consoleProblems: [], pageErrors: [] };
  const origin = new URL(baseURL).origin;
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol === 'data:' || url.protocol === 'blob:') return;
    if (url.origin !== origin) spy.foreignRequests.push(url.origin);
    if (url.pathname.startsWith('/api/')) spy.apiRequests.push(url.pathname);
  });
  page.on('websocket', () => void (spy.websockets += 1));
  page.on('console', (message) => {
    if (message.type() === 'warning' || message.type() === 'error') {
      spy.consoleProblems.push(`${message.type()}: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => void spy.pageErrors.push(error.message));
  context.on('serviceworker', () => void (spy.serviceWorkers += 1));
  return spy;
}
