// Avisos de la app (fuera de la mesa): hay una versión nueva para actualizar, e instalar la app
// (aparece una sola vez: si la instalás o tocás "Ahora no", no vuelve).
import { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { esIPhone, estaInstalada, usarInstalacion } from './instalar';

const CLAVE_VISTO = 'truco.instalar.visto';
function yaLoVio(): boolean {
  try {
    return globalThis.localStorage.getItem(CLAVE_VISTO) === '1';
  } catch {
    return false;
  }
}
function marcarVisto(): void {
  try {
    globalThis.localStorage.setItem(CLAVE_VISTO, '1');
  } catch {
    /* si no se puede guardar, puede volver a aparecer: no pasa nada */
  }
}

/** Cada cuánto se pregunta si hay versión nueva mientras la app está abierta. */
const CADA_CUANTO_MS = 15 * 60 * 1000;

/**
 * El navegador solo busca versión nueva al cargar la página. Con la app abierta o volviendo de
 * segundo plano no se enteraba hasta recargar: ahora pregunta al volver a la app, al recuperar
 * internet y cada 15 minutos.
 */
function buscarVersionNueva(registro: ServiceWorkerRegistration): void {
  const preguntar = () => {
    if (globalThis.navigator?.onLine === false) return;
    void registro.update().catch(() => {
      /* sin conexión o servidor caído: se vuelve a probar la próxima */
    });
  };
  globalThis.setInterval(preguntar, CADA_CUANTO_MS);
  globalThis.document?.addEventListener('visibilitychange', () => {
    if (globalThis.document.visibilityState === 'visible') preguntar();
  });
  globalThis.addEventListener?.('online', preguntar);
}

/** Siempre montado (para no perder el registro); `visible` es false en la mesa y el online. */
export function AvisosApp({ visible }: { visible: boolean }) {
  const {
    needRefresh: [hayNueva],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registro) {
      if (registro) buscarVersionNueva(registro);
    },
  });
  const { puede, instalar } = usarInstalacion();
  const [visto, setVisto] = useState(yaLoVio);
  const cerrar = () => {
    marcarVisto();
    setVisto(true);
  };

  if (!visible) return null;

  if (hayNueva) {
    return (
      <aside className="aviso-app" role="status">
        <p>Hay una versión nueva del juego.</p>
        <button className="boton principal" onClick={() => void updateServiceWorker(true)}>
          Actualizar
        </button>
      </aside>
    );
  }

  if (visto || estaInstalada()) return null;

  if (puede) {
    return (
      <aside className="aviso-app" aria-label="Instalar la app">
        <img src={`${import.meta.env.BASE_URL}iconos/icono-192.png`} alt="" width={48} height={48} />
        <p>Instalá Truco Argentino en tu celular: se abre a pantalla completa y se juega sin internet.</p>
        <div className="botones-aviso">
          <button
            className="boton principal"
            onClick={() => {
              void instalar().then(cerrar);
            }}
          >
            Instalar
          </button>
          <button className="enlace" onClick={cerrar}>
            Ahora no
          </button>
        </div>
      </aside>
    );
  }

  if (esIPhone()) {
    return (
      <aside className="aviso-app" aria-label="Instalar la app">
        <img src={`${import.meta.env.BASE_URL}iconos/icono-192.png`} alt="" width={48} height={48} />
        <p>
          Para instalarla en el iPhone: tocá <strong>Compartir</strong> (el cuadrado con la flecha) y después <strong>“Agregar a inicio”</strong>.
        </p>
        <div className="botones-aviso">
          <button className="enlace" onClick={cerrar}>
            Entendido
          </button>
        </div>
      </aside>
    );
  }
  return null;
}
