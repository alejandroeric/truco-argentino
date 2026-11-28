// Mesa de juego (DISENO.md 6.4): paño con luz cenital, rival arriba, rondas en el centro, tu mano
// abajo y los cantos al alcance del pulgar. El movimiento llega en la etapa 3c.
import { useEffect, useRef, useState } from 'react';
import {
  aplicarAccion,
  crearPartido,
  idCarta,
  mismaCarta,
  nombreCarta,
  puntosDeEnvido,
  quienActua,
  semillaSegura,
  vistaDelJugador,
  type Accion,
  type Carta,
  type Config,
  type Jugador,
  type Partido,
  type VistaJugador,
} from '../motor';
import { JugadorIA, type ConfigIA } from '../ia/decision';
import { NOMBRES_DIFICULTAD } from '../ia/niveles';
import { retrato, type IdReverso } from '../arte/catalogo';
import type { Rival } from '../arte/rival';
import { Retrato } from '../pantallas/Retrato';
import { Reverso } from '../pantallas/Reverso';
import { Fosforos } from './Fosforos';
import { Naipe } from './Naipe';
import { etiquetaAccion, fraseDeAccion, lineasDelResumen } from './textos';

const YO: Jugador = 0;
const RIVAL: Jugador = 1;

export function Mesa({
  config,
  configIA,
  rival,
  reverso,
  onTerminar,
  onSalir,
}: {
  config: Config;
  configIA: ConfigIA;
  rival: Rival;
  /** Reverso elegido por el jugador: es el que se ve en las cartas del rival. */
  reverso: IdReverso;
  /** Se llama una sola vez cuando termina el partido. */
  onTerminar: (gane: boolean) => void;
  onSalir: () => void;
}) {
  const [partido, setPartido] = useState<Partido>(() => crearPartido(config, semillaSegura()));
  const [historial, setHistorial] = useState<string[]>([]);
  const ia = useRef<JugadorIA>(new JugadorIA(configIA, semillaSegura()));
  /** Lo que pensó el rival en esta mano: se muestra recién cuando termina. */
  const pensamientos = useRef<string[]>([]);
  const manoRevisada = useRef(0);
  const partidoAnotado = useRef(false);
  /** Cartel fileteado con el último canto (dura un momento en el centro del paño). */
  const [cartel, setCartel] = useState<{ texto: string; quien: Jugador; clave: number } | null>(null);
  const [saliendo, setSaliendo] = useState(false);

  function aplicar(j: Jugador, accion: Accion) {
    const r = aplicarAccion(partido, j, accion);
    if (!r.ok) return;
    setHistorial((h) => [fraseDeAccion(partido, j, accion), ...h].slice(0, 10));
    if (!['jugarCarta', 'repartir', 'mostrarCartas'].includes(accion.tipo)) {
      setCartel({ texto: etiquetaAccion(partido, accion), quien: j, clave: Date.now() });
    }
    setPartido(r.partido);
  }

  // El cartel del canto se va solo.
  useEffect(() => {
    if (!cartel) return;
    const t = setTimeout(() => setCartel(null), 1800);
    return () => clearTimeout(t);
  }, [cartel]);

  function repartir() {
    ia.current.aprender(vistaDelJugador(partido, RIVAL)); // aprende con lo que se vio, incluido si mostraste
    pensamientos.current = [];
    aplicar(YO, { tipo: 'repartir' });
  }

  // Turno del rival: decide con su propia vista, después de una pausa que varía.
  useEffect(() => {
    if (quienActua(partido) !== RIVAL) return;
    const pausa = 500 + Math.random() * 900;
    const t = setTimeout(() => {
      const accion = ia.current.decidir(vistaDelJugador(partido, RIVAL));
      pensamientos.current.push(`${etiquetaAccion(partido, accion)}: ${ia.current.ultimaRazon}`);
      aplicar(RIVAL, accion);
    }, pausa);
    return () => clearTimeout(t);
  });

  // Al terminar la mano, el rival decide si muestra sus cartas para boquear (una sola vez).
  useEffect(() => {
    const m = partido.manoActual;
    if (!m.resumen || manoRevisada.current === m.numero) return;
    manoRevisada.current = m.numero;
    if (ia.current.quiereMostrar(vistaDelJugador(partido, RIVAL))) {
      pensamientos.current.push('Mostrar cartas: le ganó mintiendo y te boquea');
      aplicar(RIVAL, { tipo: 'mostrarCartas' });
    }
  });

  // Al terminar el partido se anota en las estadísticas del jugador (una sola vez).
  useEffect(() => {
    if (partido.ganador === null || partidoAnotado.current) return;
    partidoAnotado.current = true;
    onTerminar(partido.ganador === YO);
  });

  const v = vistaDelJugador(partido, YO);
  const cartasJugables = v.acciones.filter((a): a is Extract<Accion, { tipo: 'jugarCarta' }> => a.tipo === 'jugarCarta');
  const cantos = v.acciones.filter((a) => a.tipo !== 'jugarCarta' && a.tipo !== 'declararEnvido' && a.tipo !== 'repartir');
  const declaraciones = v.acciones.filter((a) => a.tipo === 'declararEnvido');
  const misPuntosEnvido = puntosDeEnvido(v.misCartasIniciales);

  const enEspera = v.actua === RIVAL;
  const objetivo = config.puntosPorChico;
  const apodo = retrato(rival.retrato).apodo;
  const pronombre = apodo.startsWith('La ') ? 'ella' : 'él';

  return (
    <main className="mesa">
      <header className="cabecera-mesa">
        <div className={`rival-cara ${enEspera ? 'pensando' : ''}`}>
          <Retrato id={rival.retrato} ancho={52} redondo decorativo />
          <div>
            <p className="apodo">{apodo}</p>
            <p className="detalle">{enEspera ? 'pensando…' : NOMBRES_DIFICULTAD[configIA.dificultad]}</p>
          </div>
        </div>
        <div className="anotador" aria-label="Anotador">
          <Fosforos nombre="Vos" puntos={v.puntos[YO]} objetivo={objetivo} />
          <Fosforos nombre={apodo.replace(/^(El|La) /, '')} puntos={v.puntos[RIVAL]} objetivo={objetivo} />
          <p className="chicos">
            Chicos {v.chicos[YO]}-{v.chicos[RIVAL]} · {v.jugadorMano === YO ? 'Sos mano' : 'Sos pie'}
          </p>
        </div>
      </header>

      <section className="mano-rival" aria-label={`El rival tiene ${v.cartasEnManoDelRival} cartas`}>
        {Array.from({ length: v.cartasEnManoDelRival }, (_, i) => (
          <Reverso key={i} id={reverso} ancho={46} />
        ))}
      </section>

      <section className="pano" aria-label="Cartas jugadas">
        <div className="luz" aria-hidden="true" />
        {[0, 1, 2].map((i) => {
          // Las tres rondas siempre están en el paño, aunque todavía no se hayan jugado.
          const r = v.rondas[i];
          const resultado = r?.resultado ?? null;
          return (
            <div key={i} className={`ronda ${resultado === null ? '' : 'jugada'}`}>
              <span className="titulo">{['Primera', 'Segunda', 'Tercera'][i]}</span>
              <Hueco carta={r?.cartas[RIVAL] ?? null} gana={resultado === RIVAL} />
              <Hueco carta={r?.cartas[YO] ?? null} gana={resultado === YO} />
              <span className="resultado">
                {resultado === null ? '' : resultado === 'parda' ? 'Parda' : resultado === YO ? 'Ganaste' : `Ganó ${pronombre}`}
              </span>
            </div>
          );
        })}
        {cartel && (
          <div key={cartel.clave} className={`cartel-canto ${cartel.quien === YO ? 'mio' : 'suyo'}`} role="status">
            <span className="quien">{cartel.quien === YO ? 'Vos' : apodo}</span>
            <span className="texto">{cartel.texto}</span>
          </div>
        )}
      </section>

      <p className={`estado ${enEspera ? 'espera' : ''}`} role="status">
        {textoDeEstado(partido, v)}
      </p>

      <section className="mi-mano" aria-label="Tus cartas">
        {v.misCartas.map((c) => {
          const accion = cartasJugables.find((a) => mismaCarta(a.carta, c));
          return (
            <button
              key={idCarta(c)}
              className="carta-mia"
              disabled={!accion}
              onClick={() => accion && aplicar(YO, accion)}
              aria-label={`Jugar el ${nombreCarta(c)}`}
            >
              <Naipe carta={c} ancho={104} decorativo />
            </button>
          );
        })}
      </section>

      {cantos.length > 0 && v.fase !== 'manoTerminada' && v.fase !== 'partidoTerminado' && (
        <section className="acciones" aria-label="Cantos">
          {cantos.map((a, i) => (
            <button
              key={i}
              className={`boton ${a.tipo === 'irseAlMazo' ? 'peligro' : a.tipo === 'noQuiero' ? '' : 'principal'}`}
              onClick={() => aplicar(YO, a)}
            >
              {etiquetaAccion(partido, a)}
            </button>
          ))}
        </section>
      )}

      <footer className="pie-mesa">
        <span className="nota">Tu envido: {misPuntosEnvido}</span>
        <details className="historial">
          <summary>Lo que pasó</summary>
          <ol>
            {historial.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ol>
        </details>
        {saliendo ? (
          <span className="confirmar-salida">
            ¿Dejar el partido?
            <button className="enlace" onClick={onSalir}>
              Sí, salir
            </button>
            <button className="enlace" onClick={() => setSaliendo(false)}>
              Seguir jugando
            </button>
          </span>
        ) : (
          <button className="enlace" onClick={() => setSaliendo(true)}>
            Salir
          </button>
        )}
      </footer>

      {declaraciones.length > 0 && (
        <section className="hoja" aria-label="Declarar envido">
          <h2>Tu envido</h2>
          <p>
            Tenés <strong>{misPuntosEnvido}</strong>. Elegí qué decir:
          </p>
          <div className="numeros">
            {declaraciones.map((a) => (
              <button
                key={a.tipo === 'declararEnvido' ? a.puntos : 0}
                className={`numero ${a.tipo === 'declararEnvido' && a.puntos === misPuntosEnvido ? 'sugerido' : ''}`}
                onClick={() => aplicar(YO, a)}
              >
                {etiquetaAccion(partido, a)}
              </button>
            ))}
          </div>
        </section>
      )}

      {v.fase === 'manoTerminada' || v.fase === 'partidoTerminado' ? (
        <Resumen
          v={v}
          pensamientos={pensamientos.current}
          puedeMostrar={v.acciones.some((a) => a.tipo === 'mostrarCartas')}
          onMostrar={() => aplicar(YO, { tipo: 'mostrarCartas' })}
          onRepartir={repartir}
          onSalir={onSalir}
          apodo={apodo}
        />
      ) : null}
    </main>
  );
}

function Hueco({ carta, gana }: { carta: Carta | null; gana: boolean }) {
  return carta ? (
    <div className={`hueco ${gana ? 'gana' : ''}`}>
      <Naipe carta={carta} ancho={62} />
    </div>
  ) : (
    <div className="hueco vacio" />
  );
}

function Resumen({
  v,
  pensamientos,
  puedeMostrar,
  onMostrar,
  onRepartir,
  onSalir,
  apodo,
}: {
  v: VistaJugador;
  pensamientos: string[];
  puedeMostrar: boolean;
  onMostrar: () => void;
  onRepartir: () => void;
  onSalir: () => void;
  apodo: string;
}) {
  if (!v.resumen) return null;
  const terminoPartido = v.fase === 'partidoTerminado';
  return (
    <section className="hoja resumen" aria-label="Resumen de la mano">
      <h2>{terminoPartido ? (v.ganadorPartido === YO ? '¡Ganaste el partido!' : `Ganó ${apodo}`) : 'Resumen de la mano'}</h2>
      <ul>
        {lineasDelResumen(v.resumen, apodo).map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
      {[RIVAL, YO].map((j) =>
        v.mostradas[j].length > 0 ? (
          <div key={j} className="mostradas">
            <span>{j === YO ? 'Mostraste' : `${apodo} mostró`}</span>
            <span className="cartas">
              {v.mostradas[j].map((c) => (
                <Naipe key={idCarta(c)} carta={c} ancho={52} />
              ))}
            </span>
          </div>
        ) : null,
      )}
      {pensamientos.length > 0 && (
        <details className="pensamientos">
          <summary>Qué pensó {apodo} en esta mano</summary>
          <ol>
            {pensamientos.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>
        </details>
      )}
      <div className="botones-hoja">
        <button className="boton principal" onClick={terminoPartido ? onSalir : onRepartir}>
          {terminoPartido ? 'Volver al menú' : 'Repartir'}
        </button>
        {puedeMostrar && (
          <button className="boton" onClick={onMostrar}>
            Mostrar cartas
          </button>
        )}
      </div>
    </section>
  );
}

function textoDeEstado(p: Partido, v: VistaJugador): string {
  if (v.fase === 'partidoTerminado') return 'Terminó el partido.';
  if (v.fase === 'manoTerminada') return 'Terminó la mano.';
  if (v.actua === RIVAL) return 'El rival está pensando…';
  const m = p.manoActual;
  switch (v.fase) {
    case 'jugando':
      return 'Te toca: jugá una carta o cantá.';
    case 'respondiendoTruco':
      return `El rival cantó ${['', 'truco', 'retruco', 'vale cuatro'][m.truco.pendiente!.nivel]}. ¿Qué respondés?`;
    case 'respondiendoEnvido':
      return `El rival cantó ${m.envido.cantos.map((x) => ({ envido: 'envido', realEnvido: 'real envido', faltaEnvido: 'falta envido' })[x]).join(' + ')}. ¿Qué respondés?`;
    case 'declarandoEnvido': {
      const delRival = m.envido.declaraciones[RIVAL];
      return delRival?.tipo === 'puntos' ? `El rival dijo ${delRival.puntos}. Te toca declarar.` : 'Envido querido: declarás vos primero.';
    }
    case 'respondiendoFlor':
      return `El rival cantó ${m.flor.nivel === 'flor' ? 'flor' : m.flor.nivel === 'contraflor' ? 'contraflor' : 'contraflor al resto'}. ¿Qué respondés?`;
    default:
      return '';
  }
}
