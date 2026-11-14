import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { InlineSplashCard } from './components/InlineSplashCard.tsx';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <InlineSplashCard />
    </StrictMode>,
  );
}
