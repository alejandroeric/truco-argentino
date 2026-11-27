// Fuerza de la mano para el truco. Para cada mano posible del rival (las que dejó la deducción),
// calcula si la IA gana jugando bien las cartas que quedan, y promedia según la certeza de cada una.
import { jerarquia, otro, type Carta, type VistaJugador } from '../motor';
import type { Creencia } from './deduccion';

/** Resultado de una ronda desde la IA: 0 la gana la IA, 1 el rival, 2 parda. */
type Res = 0 | 1 | 2;

export interface EstadoRondas {
  res: Res[];
  /** Jerarquía de la carta que cada uno tiene en la mesa en la ronda actual, o -1. */
  mesaYo: number;
  mesaEl: number;
  turnoYo: boolean;
  yoMano: boolean;
  mias: Carta[];
}

/** Misma lógica que REGLAS 3.2, desde el punto de vista de la IA. */
export function ganadorDeRondas(res: readonly Res[], yoMano: boolean): 0 | 1 | null {
  const [r1, r2, r3] = res;
  if (r1 === undefined || r2 === undefined) return null;
  const mano: 0 | 1 = yoMano ? 0 : 1;
  if (r1 === 2) {
    if (r2 !== 2) return r2;
    if (r3 === undefined) return null;
    return r3 === 2 ? mano : r3;
  }
  if (r2 === r1 || r2 === 2) return r1;
  if (r3 === undefined) return null;
  return r3 === 2 ? r1 : r3;
}

export function estadoDesdeVista(v: VistaJugador): EstadoRondas {
  const yo = v.yo;
  const el = otro(yo);
  const res: Res[] = [];
  let mesaYo = -1;
  let mesaEl = -1;
  let turnoYo = v.jugadorMano === yo;
  for (const r of v.rondas) {
    if (r.resultado !== null) {
      res.push(r.resultado === yo ? 0 : r.resultado === el ? 1 : 2);
      continue;
    }
    const cy = r.cartas[yo];
    const ce = r.cartas[el];
    mesaYo = cy ? jerarquia(cy) : -1;
    mesaEl = ce ? jerarquia(ce) : -1;
    turnoYo = ce && !cy ? true : cy && !ce ? false : r.empieza === yo;
  }
  return { res, mesaYo, mesaEl, turnoYo, yoMano: v.jugadorMano === yo, mias: [...v.misCartas] };
}

/** ¿La ronda actual define la mano, pase lo que pase? */
export function esRondaDefinitoria(e: EstadoRondas): boolean {
  return ganadorDeRondas([...e.res, 0], e.yoMano) !== null && ganadorDeRondas([...e.res, 1], e.yoMano) !== null;
}

function sin(arr: readonly number[], i: number): number[] {
  const copia = arr.slice();
  copia.splice(i, 1);
  return copia;
}

/** ¿Gana la IA si los dos juegan perfecto, conociendo esta mano del rival? */
function gana(mias: number[], suyas: number[], res: Res[], mesaYo: number, mesaEl: number, turnoYo: boolean, yoMano: boolean): boolean {
  const g = ganadorDeRondas(res, yoMano);
  if (g !== null) return g === 0;
  if (turnoYo) {
    for (let i = 0; i < mias.length; i++) {
      if (jugarYo(mias[i]!, sin(mias, i), suyas, res, mesaEl, yoMano)) return true;
    }
    return false;
  }
  for (let i = 0; i < suyas.length; i++) {
    if (!jugarEl(suyas[i]!, mias, sin(suyas, i), res, mesaYo, yoMano)) return false;
  }
  return true;
}

function jugarYo(carta: number, mias: number[], suyas: number[], res: Res[], mesaEl: number, yoMano: boolean): boolean {
  if (mesaEl < 0) return gana(mias, suyas, res, carta, -1, false, yoMano);
  return cerrarRonda(carta, mesaEl, mias, suyas, res, yoMano);
}

function jugarEl(carta: number, mias: number[], suyas: number[], res: Res[], mesaYo: number, yoMano: boolean): boolean {
  if (mesaYo < 0) return gana(mias, suyas, res, -1, carta, true, yoMano);
  return cerrarRonda(mesaYo, carta, mias, suyas, res, yoMano);
}

function cerrarRonda(yo: number, el: number, mias: number[], suyas: number[], res: Res[], yoMano: boolean): boolean {
  const r: Res = yo > el ? 0 : yo < el ? 1 : 2;
  const turnoYo = r === 0 ? true : r === 1 ? false : yoMano;
  return gana(mias, suyas, [...res, r], -1, -1, turnoYo, yoMano);
}

/**
 * Suma el peso de las manos del rival contra las que la IA gana. Muchas manos tienen la misma
 * fuerza para el truco (por ejemplo, cualquier 3 + 12 + 5), así que el resultado se recuerda.
 */
function pesoAFavor(cre: Creencia, ganaContra: (suyas: number[]) => boolean): number {
  const memo = new Map<string, boolean>();
  let favor = 0;
  for (const m of cre.manos) {
    const clave = m.fuerzas.slice().sort((a, b) => a - b).join(',');
    let resultado = memo.get(clave);
    if (resultado === undefined) {
      resultado = ganaContra(m.fuerzas);
      memo.set(clave, resultado);
    }
    if (resultado) favor += m.peso;
  }
  return favor;
}

/** Probabilidad de ganar la mano (el truco) según lo que la IA cree de las cartas del rival. */
export function probGanarTruco(e: EstadoRondas, cre: Creencia): number {
  if (cre.total <= 0) return 0.5;
  const mias = e.mias.map(jerarquia);
  return pesoAFavor(cre, (suyas) => gana(mias, suyas, e.res, e.mesaYo, e.mesaEl, e.turnoYo, e.yoMano)) / cre.total;
}

/** Para cada carta que la IA puede jugar ahora, la probabilidad de ganar la mano si la juega. */
export function evaluarCartas(e: EstadoRondas, cre: Creencia): { carta: Carta; prob: number }[] {
  const mias = e.mias.map(jerarquia);
  return e.mias.map((carta, i) => {
    if (cre.total <= 0) return { carta, prob: 0.5 };
    const resto = sin(mias, i);
    const favor = pesoAFavor(cre, (suyas) => jugarYo(mias[i]!, resto, suyas, e.res, e.mesaEl, e.yoMano));
    return { carta, prob: favor / cre.total };
  });
}

/** Potencia de una mano para el truco: suma de las dos cartas más altas (de 2 a 27). */
export function potencia(cartas: readonly Carta[]): number {
  const j = cartas.map(jerarquia).sort((a, b) => b - a);
  return (j[0] ?? 0) + (j[1] ?? 0);
}
