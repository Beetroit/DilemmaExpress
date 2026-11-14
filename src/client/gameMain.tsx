import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GameCab } from './components/GameCab.tsx';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <GameCab />
    </StrictMode>,
  );
}
