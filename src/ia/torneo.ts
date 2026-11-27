// Partidos completos entre dos competidores (IA o rival al azar), para medir niveles.
import {
  aplicarAccion,
  crearPartido,
  fase,
  quienActua,
  vistaDelJugador,
  type Accion,
  type Config,
  type EstadoRng,
  type Jugador,
  type Partido,
  type VistaJugador,
} from '../motor';
import { elegirAlAzar } from '../mesa/rivalAlAzar';

export interface Competidor {
  decidir(v: VistaJugador): Accion;
  quiereMostrar?(v: VistaJugador): boolean;
  aprender?(v: VistaJugador): void;
}

export class RivalAlAzar implements Competidor {
  constructor(private rng: EstadoRng) {}
  decidir(v: VistaJugador): Accion {
    const [accion, siguiente] = elegirAlAzar(
      { ...v, acciones: v.acciones.filter((a) => a.tipo !== 'repartir' && a.tipo !== 'mostrarCartas') },
      this.rng,
    );
    this.rng = siguiente;
    return accion;
  }
}

function aplicar(p: Partido, j: Jugador, accion: Accion): Partido {
  const r = aplicarAccion(p, j, accion);
  if (!r.ok) throw new Error(`Jugada ilegal de ${j}: ${JSON.stringify(accion)} (${r.error})`);
  return r.partido;
}

export interface ResultadoPartido {
  ganador: Jugador;
  manos: number;
  decisiones: number;
  msMaximoPorDecision: number;
  msTotal: number;
}

/** Juega un partido completo: `a` se sienta en la silla 0 y `b` en la 1. */
export function jugarPartido(a: Competidor, b: Competidor, config: Config, semilla: EstadoRng): ResultadoPartido {
  const sillas: [Competidor, Competidor] = [a, b];
  let p = crearPartido(config, semilla);
  let decisiones = 0;
  let msMaximo = 0;
  const inicio = performance.now();
  for (let paso = 0; paso < 50_000; paso++) {
    const f = fase(p);
    if (f === 'partidoTerminado') break;
    if (f === 'manoTerminada') {
      for (const j of [0, 1] as const) {
        const v = vistaDelJugador(p, j);
        if (sillas[j].quiereMostrar?.(v)) p = aplicar(p, j, { tipo: 'mostrarCartas' });
      }
      for (const j of [0, 1] as const) sillas[j].aprender?.(vistaDelJugador(p, j));
      if (fase(p) === 'partidoTerminado') break;
      p = aplicar(p, 0, { tipo: 'repartir' });
      continue;
    }
    const j = quienActua(p)!;
    const t0 = performance.now();
    const accion = sillas[j].decidir(vistaDelJugador(p, j));
    msMaximo = Math.max(msMaximo, performance.now() - t0);
    decisiones++;
    p = aplicar(p, j, accion);
  }
  if (p.ganador === null) throw new Error('El partido no terminó');
  return {
    ganador: p.ganador,
    manos: p.manoActual.numero,
    decisiones,
    msMaximoPorDecision: msMaximo,
    msTotal: performance.now() - inicio,
  };
}
