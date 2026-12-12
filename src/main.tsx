import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { preloadPhoneModel } from './ui/player/Phone3D';

const loader = document.getElementById('boot');
const bar = loader?.querySelector<HTMLElement>('.boot__bar > i');

function start() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  loader?.classList.add('is-done');
  window.setTimeout(() => loader?.remove(), 400);
}

// Customer links (story, reward) open instantly on phones; the owner tool waits for the 3D phone, at most 8 s.
if (/^#\/(wrap|w\/[^/]+\/wrap|reward)\//.test(location.hash) || !loader) {
  loader?.remove();
  start();
  preloadPhoneModel().catch(() => undefined);
} else {
  const ready = preloadPhoneModel((share) => { if (bar) bar.style.transform = `scaleX(${share})`; }).catch(() => undefined);
  const timeout = new Promise((resolve) => window.setTimeout(resolve, 8000));
  void Promise.race([ready, timeout]).then(start);
}
