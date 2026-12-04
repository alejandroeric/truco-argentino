// Botón "i" y la hoja con las reglas que tomamos como válidas (REGLAS.md). Se abre encima de lo que
// haya (también en la mesa, sin cortar el partido) y se cierra con "Cerrar" o con Escape.
import { useEffect, useState } from 'react';
import texto from '../../REGLAS.md?raw';
import { aHtml, seccionesParaJugar } from './markdown';

const HTML = aHtml(seccionesParaJugar(texto));

function HojaReglas({ onCerrar }: { onCerrar: () => void }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    globalThis.addEventListener('keydown', tecla);
    return () => globalThis.removeEventListener('keydown', tecla);
  }, [onCerrar]);
  return (
    <div className="reglas" role="dialog" aria-modal="true" aria-labelledby="titulo-reglas">
      <div className="encabezado">
        <h2 id="titulo-reglas">Reglas del truco</h2>
        <button className="enlace" onClick={onCerrar} autoFocus>
          Cerrar
        </button>
      </div>
      <p className="nota">Reglamento oficial de la ASART (2017), con las decisiones que tomamos para esta app.</p>
      <div className="texto-reglas" dangerouslySetInnerHTML={{ __html: HTML }} />
      <button className="boton" onClick={onCerrar}>
        Cerrar
      </button>
    </div>
  );
}

/** El botón "i": abre las reglas. */
export function BotonReglas({ className = '' }: { className?: string }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <button className={`boton-info ${className}`} onClick={() => setAbierta(true)} aria-label="Reglas del truco" title="Reglas del truco">
        i
      </button>
      {abierta && <HojaReglas onCerrar={() => setAbierta(false)} />}
    </>
  );
}
