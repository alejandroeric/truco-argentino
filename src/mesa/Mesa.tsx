// Mesa de juego. En la etapa 3a sigue con el aspecto de prueba; el diseño de la mesa es la etapa 3b.
import { useEffect, useRef, useState } from 'react';
import {
  aplicarAccion,
  crearPartido,
  idCarta,
  mismaCarta,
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
import { retrato } from '../arte/catalogo';
import type { Rival } from '../arte/rival';
import { Retrato } from '../pantallas/Retrato';
import { NOMBRE, etiquetaAccion, fraseDeAccion, lineasDelResumen } from './textos';

const YO: Jugador = 0;
const RIVAL: Jugador = 1;

export function Mesa({
  config,
  configIA,
  rival,
  onTerminar,
  onSalir,
}: {
  config: Config;
  configIA: ConfigIA;
  rival: Rival;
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

  function aplicar(j: Jugador, accion: Accion) {
    const r = aplicarAccion(partido, j, accion);
    if (!r.ok) return;
    setHistorial((h) => [fraseDeAccion(partido, j, accion), ...h].slice(0, 10));
    setPartido(r.partido);
  }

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

  return (
    <main className="mesa">
      <header className="marcador">
        <Tanteador nombre="Vos" puntos={v.puntos[0]} chicos={v.chicos[0]} />
        <div className="info">
          {retrato(rival.retrato).apodo} · {NOMBRES_DIFICULTAD[configIA.dificultad]}
          <br />
          A {config.puntosPorChico}
          {config.conFlor ? ', con flor' : ''}
          <br />
          Mano {v.numeroDeMano} · {v.jugadorMano === YO ? 'sos mano' : 'sos pie'}
        </div>
        <Tanteador nombre="Rival" puntos={v.puntos[1]} chicos={v.chicos[1]} />
      </header>

      <section className="rival" aria-label="Rival y sus cartas">
        <div className="cara-rival">
          <Retrato id={rival.retrato} ancho={64} redondo />
          <span>{retrato(rival.retrato).apodo}</span>
        </div>
        {Array.from({ length: v.cartasEnManoDelRival }, (_, i) => (
          <div key={i} className="carta dorso" aria-label="Carta del rival boca abajo" />
        ))}
        {v.mostradas[RIVAL].length > 0 && (
          <div className="mostradas">
            Mostró: {v.mostradas[RIVAL].map((c) => <CartaVista key={idCarta(c)} carta={c} chica />)}
          </div>
        )}
      </section>

      <section className="rondas" aria-label="Cartas jugadas">
        {v.rondas.map((r, i) => (
          <div key={i} className="ronda">
            <span className="titulo">{['Primera', 'Segunda', 'Tercera'][i]}</span>
            <Hueco carta={r.cartas[RIVAL]} />
            <Hueco carta={r.cartas[YO]} />
            <span className="resultado">
              {r.resultado === null ? '' : r.resultado === 'parda' ? 'Parda' : `Gana ${NOMBRE[r.resultado]}`}
            </span>
          </div>
        ))}
      </section>

      <p className="estado" role="status">{textoDeEstado(partido, v)}</p>

      {v.fase === 'manoTerminada' || v.fase === 'partidoTerminado' ? (
        <Resumen v={v} pensamientos={pensamientos.current} onRepartir={repartir} onSalir={onSalir} />
      ) : null}

      {declaraciones.length > 0 && (
        <section className="declarar" aria-label="Declarar envido">
          <p>Tenés {misPuntosEnvido}. Elegí qué decir:</p>
          <div className="numeros">
            {declaraciones.map((a) => (
              <button
                key={a.tipo === 'declararEnvido' ? a.puntos : 0}
                className={a.tipo === 'declararEnvido' && a.puntos === misPuntosEnvido ? 'sugerido' : ''}
                onClick={() => aplicar(YO, a)}
              >
                {etiquetaAccion(partido, a)}
              </button>
            ))}
          </div>
        </section>
      )}

      {cantos.length > 0 && (
        <section className="cantos" aria-label="Cantos">
          {cantos.map((a, i) => (
            <button key={i} className={a.tipo === 'irseAlMazo' ? 'mazo' : ''} onClick={() => aplicar(YO, a)}>
              {etiquetaAccion(partido, a)}
            </button>
          ))}
        </section>
      )}

      <section className="mis-cartas" aria-label="Tus cartas">
        {v.misCartas.map((c) => {
          const accion = cartasJugables.find((a) => mismaCarta(a.carta, c));
          return (
            <button
              key={idCarta(c)}
              className="carta-boton"
              disabled={!accion}
              onClick={() => accion && aplicar(YO, accion)}
              aria-label={`Jugar ${c.numero} de ${c.palo}`}
            >
              <CartaVista carta={c} />
            </button>
          );
        })}
      </section>
      {v.misCartasIniciales.length > 0 && <p className="nota">Tu envido: {misPuntosEnvido}</p>}

      <section className="historial" aria-label="Lo que pasó">
        <h2>Lo que pasó</h2>
        <ol>
          {historial.map((h, i) => (
            <li key={i}>{h}</li>
          ))}
        </ol>
      </section>

      <button className="salir" onClick={onSalir}>Salir al inicio</button>
    </main>
  );
}

function Tanteador({ nombre, puntos, chicos }: { nombre: string; puntos: number; chicos: number }) {
  return (
    <div className="tanteador">
      <span className="nombre">{nombre}</span>
      <span className="puntos">{puntos}</span>
      <span className="chicos">Chicos: {chicos}</span>
    </div>
  );
}

function Hueco({ carta }: { carta: Carta | null }) {
  return carta ? <CartaVista carta={carta} chica /> : <div className="carta vacia" />;
}

function CartaVista({ carta, chica = false }: { carta: Carta; chica?: boolean }) {
  return (
    <div className={`carta ${carta.palo} ${chica ? 'chica' : ''}`}>
      <span className="numero">{carta.numero}</span>
      <span className="palo">{carta.palo}</span>
    </div>
  );
}

function Resumen({
  v,
  pensamientos,
  onRepartir,
  onSalir,
}: {
  v: VistaJugador;
  pensamientos: string[];
  onRepartir: () => void;
  onSalir: () => void;
}) {
  if (!v.resumen) return null;
  return (
    <section className="resumen" aria-label="Resumen de la mano">
      <h2>Resumen de la mano</h2>
      <ul>
        {lineasDelResumen(v.resumen).map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
      {pensamientos.length > 0 && (
        <details className="pensamientos">
          <summary>Qué pensó el rival en esta mano</summary>
          <ol>
            {pensamientos.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>
        </details>
      )}
      {v.mostradas[YO].length > 0 && (
        <p className="mostradas">
          Mostraste: {v.mostradas[YO].map((c) => <CartaVista key={idCarta(c)} carta={c} chica />)}
        </p>
      )}
      {v.fase === 'partidoTerminado' ? (
        <>
          <p className="final">{v.ganadorPartido === YO ? '¡Ganaste el partido!' : 'Ganó el rival el partido.'}</p>
          <button className="principal" onClick={onSalir}>Jugar otro partido</button>
        </>
      ) : (
        <button className="principal" onClick={onRepartir}>Repartir</button>
      )}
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
