import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './app.tsx';
import { applyLanguage, LANGUAGE_STORAGE_KEY } from './i18n/index.ts';
import { pickLanguage } from './i18n/pick-language.ts';
import { registerServiceWorker } from './pwa/register-sw.ts';
import { applyTheme, THEME_STORAGE_KEY } from './theme/apply-theme.ts';
import { pickTheme } from './theme/pick-theme.ts';
import './styles/index.css';

// Apply (not choose): nothing is stored until the user picks something.
applyLanguage(pickLanguage(localStorage.getItem(LANGUAGE_STORAGE_KEY), navigator.languages));
applyTheme(
  pickTheme(
    localStorage.getItem(THEME_STORAGE_KEY),
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  ),
);

const root = document.getElementById('root');
if (!root) throw new Error('main.tsx: the #root element is missing from index.html');

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);

registerServiceWorker();
