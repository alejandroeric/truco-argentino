import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './mesa/Mesa';
import './mesa/mesa.css';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
