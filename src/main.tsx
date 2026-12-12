import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { preloadPhoneModel } from './ui/player/Phone3D';

const loader = document.getElementById('boot');
const bar = loader?.querySelector<HTMLElement>('.boot__bar > i');

let rendered = false;
function render() {
  if (rendered) return;
  rendered = true;
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

function start() {
  render();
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
  // Render the app behind the loader once the model is in, then lift the loader after the phone's first frame
  // (or right away on screens without a phone). The 8 s cap still holds.
  void Promise.race([ready, timeout]).then(() => {
    const lift = () => start();
    window.addEventListener('phone3d-ready', lift, { once: true });
    window.setTimeout(lift, 3000);
    render();
    requestAnimationFrame(() => requestAnimationFrame(() => { if (!document.querySelector('.phone-3d')) lift(); }));
  });
}
