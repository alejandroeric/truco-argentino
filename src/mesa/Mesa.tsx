// Mesa mínima de la Fase 1: sirve para jugar partidos completos contra un rival al azar y
// comprobar el motor con los ojos. Sin diseño a propósito (el diseño es la Fase 3).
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
  type EstadoRng,
  type Jugador,
  type Partido,
  type VistaJugador,
} from '../motor';
import { elegirAlAzar } from './rivalAlAzar';
import { NOMBRE, etiquetaAccion, fraseDeAccion, lineasDelResumen } from './textos';

const YO: Jugador = 0;
const RIVAL: Jugador = 1;
const PAUSA_RIVAL_MS = 800;

export function App() {
  const [config, setConfig] = useState<Config | null>(null);
  if (!config) return <Inicio onEmpezar={setConfig} />;
  return <Mesa config={config} onSalir={() => setConfig(null)} />;
}

function Inicio({ onEmpezar }: { onEmpezar: (c: Config) => void }) {
  const [puntos, setPuntos] = useState<15 | 30>(30);
  const [conFlor, setConFlor] = useState(false);
  return (
    <main className="inicio">
      <h1>Truco Argentino</h1>
      <p className="nota">Mesa de prueba de la Fase 1. Jugás contra un rival que elige al azar.</p>
      <fieldset>
        <legend>Puntos por chico</legend>
        <label><input type="radio" checked={puntos === 30} onChange={() => setPuntos(30)} /> A 30 (malas y buenas)</label>
        <label><input type="radio" checked={puntos === 15} onChange={() => setPuntos(15)} /> A 15</label>
      </fieldset>
      <fieldset>
        <legend>Flor</legend>
        <label><input type="radio" checked={!conFlor} onChange={() => setConFlor(false)} /> Sin flor</label>
        <label><input type="radio" checked={conFlor} onChange={() => setConFlor(true)} /> Con flor</label>
      </fieldset>
      <p className="nota">El partido es al mejor de 3 chicos.</p>
      <button className="principal" onClick={() => onEmpezar({ puntosPorChico: puntos, conFlor })}>
        Empezar partido
      </button>
    </main>
  );
}

function Mesa({ config, onSalir }: { config: Config; onSalir: () => void }) {
  const [partido, setPartido] = useState<Partido>(() => crearPartido(config, semillaSegura()));
  const [historial, setHistorial] = useState<string[]>([]);
  const rngRival = useRef<EstadoRng>(semillaSegura());

  function aplicar(j: Jugador, accion: Accion) {
    const r = aplicarAccion(partido, j, accion);
    if (!r.ok) return;
    setHistorial((h) => [fraseDeAccion(partido, j, accion), ...h].slice(0, 10));
    setPartido(r.partido);
  }

  // Turno del rival: decide con su propia vista, después de una pausa.
  useEffect(() => {
    if (quienActua(partido) !== RIVAL) return;
    const t = setTimeout(() => {
      const [accion, rng] = elegirAlAzar(vistaDelJugador(partido, RIVAL), rngRival.current);
      rngRival.current = rng;
      aplicar(RIVAL, accion);
    }, PAUSA_RIVAL_MS);
    return () => clearTimeout(t);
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
          A {config.puntosPorChico}
          {config.conFlor ? ', con flor' : ''}
          <br />
          Mano {v.numeroDeMano} · {v.jugadorMano === YO ? 'sos mano' : 'sos pie'}
        </div>
        <Tanteador nombre="Rival" puntos={v.puntos[1]} chicos={v.chicos[1]} />
      </header>

      <section className="rival" aria-label="Cartas del rival">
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
        <Resumen v={v} onRepartir={() => aplicar(YO, { tipo: 'repartir' })} onSalir={onSalir} />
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

function Resumen({ v, onRepartir, onSalir }: { v: VistaJugador; onRepartir: () => void; onSalir: () => void }) {
  if (!v.resumen) return null;
  return (
    <section className="resumen" aria-label="Resumen de la mano">
      <h2>Resumen de la mano</h2>
      <ul>
        {lineasDelResumen(v.resumen).map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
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
