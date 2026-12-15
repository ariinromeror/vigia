import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { applyLanguage } from '../i18n/index.ts';

afterEach(() => {
  // demo-build tests run in the node environment: there is no DOM to reset.
  if (typeof document === 'undefined') return;
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('lang');
  applyLanguage('es');
});
