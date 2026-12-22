import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { setNetwork } from '../api/network.ts';
import { setPasskeyClient } from '../passkeys/passkey-client.ts';
import { App } from '../app.tsx';
import { applyLanguage, LANGUAGE_STORAGE_KEY } from '../i18n/index.ts';
import { pickLanguage } from '../i18n/pick-language.ts';
import { applyTheme, THEME_STORAGE_KEY } from '../theme/apply-theme.ts';
import { pickTheme } from '../theme/pick-theme.ts';
import { DemoBanner } from './demo-banner.tsx';
import { demoLanguage } from './demo-language.ts';
import { demoPasskeyClient } from './demo-passkey-client.ts';
import { createDemoFetch } from './demo-fetch.ts';
import { DemoWebSocket } from './demo-socket.ts';
import { createDemoState } from './demo-state.ts';
import { applyLangParam } from './lang-param.ts';
import '../styles/index.css';

applyLanguage(pickLanguage(localStorage.getItem(LANGUAGE_STORAGE_KEY), navigator.languages));
applyLangParam(window.location.search);

// Before anything is drawn: from here on the app can only talk to the simulator. No service worker is registered.
setNetwork({
  fetch: createDemoFetch(createDemoState(Date.now, demoLanguage(), demoLanguage)),
  WebSocket: DemoWebSocket,
  serviceWorker: null,
  demo: true,
});

setPasskeyClient(demoPasskeyClient);

applyTheme(
  pickTheme(
    localStorage.getItem(THEME_STORAGE_KEY),
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  ),
);

const root = document.getElementById('root');
if (!root) throw new Error('main-demo.tsx: the #root element is missing from index.html');

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <DemoBanner />
      <App />
    </BrowserRouter>
  </StrictMode>,
);
