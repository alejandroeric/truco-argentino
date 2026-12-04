import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/milonga/400.css';
import '@fontsource-variable/archivo';
import { App } from './App';
import { capturarInstalacion } from './pwa/instalar';
import './estilos/base.css';
import './estilos/pantallas.css';
import './mesa/mesa.css';

capturarInstalacion();

const raiz = createRoot(document.getElementById('raiz')!);

// Pantallas de demostración, solo en desarrollo (no llegan a la app publicada).
if (import.meta.env.DEV && new URLSearchParams(location.search).get('demo') === 'revelacion') {
  void import('./mesa/DemoRevelacion').then(({ DemoRevelacion }) =>
    raiz.render(
      <StrictMode>
        <DemoRevelacion />
      </StrictMode>,
    ),
  );
} else {
  raiz.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
