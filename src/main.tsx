import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/milonga/400.css';
import '@fontsource-variable/archivo';
import { App } from './App';
import './estilos/base.css';
import './estilos/pantallas.css';
import './mesa/mesa.css';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
