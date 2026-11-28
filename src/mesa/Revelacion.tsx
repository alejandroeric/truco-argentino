// El momento memorable (DISENO.md 6.5): en una falta envido o una flor querida, la mesa se
// oscurece y las cartas del ganador se dan vuelta de a una; el número aparece al final.
// Solo se muestran las cartas que el reglamento obliga a mostrar (las del ganador).
import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import type { IdReverso } from '../arte/catalogo';
import { idCarta, type Jugador, type VistaJugador } from '../motor';
import { Reverso } from '../pantallas/Reverso';
import { Naipe } from './Naipe';

const PAUSA = 0.75; // segundos entre carta y carta

export function Revelacion({
  v,
  apodo,
  reverso,
  onListo,
}: {
  v: VistaJugador;
  apodo: string;
  reverso: IdReverso;
  onListo: () => void;
}) {
  const reducir = useReducedMotion();
  const r = v.resumen!;
  const esFlor = r.flor?.querida === true;
  const ganador: Jugador = esFlor ? r.flor!.ganador : r.envido!.ganador;
  const puntos = esFlor ? r.flor!.puntos : r.envido!.puntos;
  const cartas = v.mostradas[ganador];
  const titulo = esFlor ? 'Flor querida' : v.envido.cantos.includes('faltaEnvido') ? 'Falta envido' : 'Envido';
  const nombre = (j: Jugador): string => (j === v.yo ? 'Vos' : apodo);
  const dijo = (j: Jugador): string => {
    const d = v.envido.declaraciones[j];
    return d === null ? '—' : d.tipo === 'sonBuenas' ? 'Son buenas' : String(d.puntos);
  };

  const duracion = reducir ? 0 : cartas.length * PAUSA + 0.6;
  const [termino, setTermino] = useState(reducir);
  const enfocar = useCallback((el: HTMLElement | null) => el?.focus(), []);
  useEffect(() => {
    if (reducir) return;
    const t = setTimeout(() => setTermino(true), duracion * 1000);
    return () => clearTimeout(t);
  }, [duracion, reducir]);

  return (
    <div
      className="revelacion"
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      tabIndex={-1}
      ref={enfocar}
      onClick={() => (termino ? onListo() : setTermino(true))}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onListo();
      }}
    >
      <div className="contenido">
        <h2>{titulo}</h2>
        {!esFlor && (
          <p className="declarado">
            Vos: <strong>{dijo(v.yo)}</strong> · {apodo}: <strong>{dijo(v.yo === 0 ? 1 : 0)}</strong>
          </p>
        )}
        <div className="cartas-revelacion">
          {cartas.map((c, i) => (
            <div key={idCarta(c)} className="carta-3d">
              <motion.div
                className="caras"
                initial={reducir || termino ? false : { rotateY: 180 }}
                animate={{ rotateY: 0 }}
                transition={{ delay: reducir ? 0 : 0.3 + i * PAUSA, type: 'spring', duration: 0.6, bounce: 0.15 }}
              >
                <div className="cara frente">
                  <Naipe carta={c} ancho={96} />
                </div>
                <div className="cara dorso">
                  <Reverso id={reverso} ancho={96} />
                </div>
              </motion.div>
            </div>
          ))}
        </div>
        {termino ? (
          <motion.p className="ganador" initial={reducir ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            {ganador === v.yo ? '¡Ganaste' : `¡Gana ${nombre(ganador)}`} con {esFlor ? 'la flor' : 'el envido'}! +{puntos}
          </motion.p>
        ) : (
          <p className="nota">Tocá para ver todo de una</p>
        )}
        {termino && (
          <button
            className="boton principal"
            onClick={(e) => {
              e.stopPropagation();
              onListo();
            }}
          >
            Seguir
          </button>
        )}
      </div>
    </div>
  );
}
