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

export function AvisosApp() {
  const {
    needRefresh: [hayNueva],
    updateServiceWorker,
  } = useRegisterSW();
  const { puede, instalar } = usarInstalacion();
  const [visto, setVisto] = useState(yaLoVio);
  const cerrar = () => {
    marcarVisto();
    setVisto(true);
  };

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
