// Cuánto vale cada punto según el tanteador. La IA no compara puntos sueltos sino cómo cambia
// su probabilidad de ganar el chico o el partido.
import { CHICOS_PARA_GANAR, type Jugador } from '../motor';

/** Cuántos puntos suele ganar quien gana una mano (aproximación para la cuenta). */
const PUNTOS_POR_MANO: readonly (readonly [number, number])[] = [
  [1, 0.3],
  [2, 0.3],
  [3, 0.2],
  [4, 0.12],
  [5, 0.08],
];

const tablas = new Map<number, number[][]>();

/** Probabilidad de que quien tiene `a` puntos llegue al objetivo antes que quien tiene `b`. */
export function probGanarChico(a: number, b: number, objetivo: number): number {
  if (a >= objetivo) return 1;
  if (b >= objetivo) return 0;
  let tabla = tablas.get(objetivo);
  if (!tabla) {
    tabla = Array.from({ length: objetivo }, () => new Array<number>(objetivo).fill(0));
    const valor = (x: number, y: number): number => (x >= objetivo ? 1 : y >= objetivo ? 0 : tabla![x]![y]!);
    for (let x = objetivo - 1; x >= 0; x--) {
      for (let y = objetivo - 1; y >= 0; y--) {
        let v = 0;
        for (const [k, p] of PUNTOS_POR_MANO) v += 0.5 * p * valor(x + k, y) + 0.5 * p * valor(x, y + k);
        tabla[x]![y] = v;
      }
    }
    tablas.set(objetivo, tabla);
  }
  return tabla[a]![b]!;
}

/** Probabilidad de ganar el partido desde un chico que recién empieza (gana el que llega a `necesarios`). */
function desdeChicoNuevo(chicosYo: number, chicosEl: number, necesarios: number): number {
  if (chicosYo >= necesarios) return 1;
  if (chicosEl >= necesarios) return 0;
  return 0.5 * desdeChicoNuevo(chicosYo + 1, chicosEl, necesarios) + 0.5 * desdeChicoNuevo(chicosYo, chicosEl + 1, necesarios);
}

export function probGanarPartido(chicosYo: number, chicosEl: number, pChico: number, necesarios = CHICOS_PARA_GANAR): number {
  return pChico * desdeChicoNuevo(chicosYo + 1, chicosEl, necesarios) + (1 - pChico) * desdeChicoNuevo(chicosYo, chicosEl + 1, necesarios);
}

export interface Marcador {
  yo: Jugador;
  puntos: readonly [number, number];
  chicos: readonly [number, number];
  objetivo: number;
  /** Chicos que hay que ganar (1 o 2). Si falta, 2 (al mejor de 3). */
  necesarios?: number;
}

/**
 * Valor de un resultado en el que la IA suma `gano` y el rival `gana`.
 * - 'puntos': diferencia de puntos (Dominguero).
 * - 'chico': probabilidad de ganar el chico (Canchero).
 * - 'partido': probabilidad de ganar el partido (Taita).
 * Todas se comparan entre opciones de una misma decisión, así que la escala no importa.
 */
export function utilidad(m: Marcador, gano: number, gana: number, modo: 'puntos' | 'chico' | 'partido'): number {
  if (modo === 'puntos') return gano - gana;
  const el: Jugador = m.yo === 0 ? 1 : 0;
  const a = Math.min(m.objetivo, m.puntos[m.yo] + gano);
  const b = Math.min(m.objetivo, m.puntos[el] + gana);
  const pChico = a >= m.objetivo ? 1 : b >= m.objetivo ? 0 : probGanarChico(a, b, m.objetivo);
  if (modo === 'chico') return pChico;
  return probGanarPartido(m.chicos[m.yo], m.chicos[el], pChico, m.necesarios);
}

/** ¿Perder esta cantidad de puntos le da el chico al rival? */
export function leDaElChico(m: Marcador, puntosParaElRival: number): boolean {
  const el: Jugador = m.yo === 0 ? 1 : 0;
  return m.puntos[el] + puntosParaElRival >= m.objetivo;
}
