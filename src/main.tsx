import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { preloadPhoneModel } from './ui/player/Phone3D';

// Fetch the 3D phone in the background right away, so it is ready before anyone opens a preview.
preloadPhoneModel().catch(() => undefined);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
