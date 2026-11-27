// Cálculos puros de puntos y resultados (REGLAS 3, 4, 5, 6).
import type { CantoEnvido, Jugador, NivelTruco, Ronda } from './tipos';

/** Secuencias válidas de envido (REGLAS 4.3): E{0,2} R? F?, sin bajar nunca. */
export function esSecuenciaValida(cantos: readonly CantoEnvido[]): boolean {
  if (cantos.length === 0) return false;
  const letras = cantos.map((x) => (x === 'envido' ? 'E' : x === 'realEnvido' ? 'R' : 'F')).join('');
  return /^E{0,2}R?F?$/.test(letras);
}

/** Qué cantos de envido se pueden agregar a la secuencia actual. */
export function siguientesCantosEnvido(cantos: readonly CantoEnvido[]): CantoEnvido[] {
  const posibles: CantoEnvido[] = ['envido', 'realEnvido', 'faltaEnvido'];
  return posibles.filter((x) => esSecuenciaValida([...cantos, x]));
}

/** Puntos de un envido querido sin falta: envido 2, real envido 3. */
function sumaSinFalta(cantos: readonly CantoEnvido[]): number {
  return cantos.reduce((s, x) => s + (x === 'envido' ? 2 : x === 'realEnvido' ? 3 : 0), 0);
}

export function incluyeFalta(cantos: readonly CantoEnvido[]): boolean {
  return cantos.includes('faltaEnvido');
}

/** Puntos de un envido querido. Si hay falta, vale solo la falta (REGLAS 4.3). */
export function puntosEnvidoQuerido(cantos: readonly CantoEnvido[], valorFalta: number): number {
  return incluyeFalta(cantos) ? valorFalta : sumaSinFalta(cantos);
}

/** Puntos de un envido no querido: lo querido de la secuencia sin el último canto, o 1 (REGLAS 4.3). */
export function puntosEnvidoNoQuerido(cantos: readonly CantoEnvido[]): number {
  if (cantos.length <= 1) return 1;
  return sumaSinFalta(cantos.slice(0, -1));
}

export function estaEnMalas(puntos: number): boolean {
  return puntos <= 15;
}

/**
 * Valor de la falta envido (REGLAS 4.4).
 * A 30: con los dos en malas, gana el chico (vale lo que le falta al ganador).
 *       Si alguno está en buenas, lo que le falta al que va ganando para llegar a 30.
 * A 15: lo que le falta al que va ganando para llegar a 15.
 */
export function valorFalta(puntos: readonly [number, number], objetivo: 15 | 30, ganador: Jugador): number {
  if (objetivo === 30 && estaEnMalas(puntos[0]) && estaEnMalas(puntos[1])) {
    return objetivo - puntos[ganador];
  }
  return objetivo - Math.max(puntos[0], puntos[1]);
}

/** Valor de la contraflor al resto (REGLAS 5.3): como la falta, más 3 por cada flor. */
export function valorContraflorAlResto(
  puntos: readonly [number, number],
  objetivo: 15 | 30,
  ganador: Jugador,
): number {
  if (objetivo === 30 && estaEnMalas(puntos[0]) && estaEnMalas(puntos[1])) {
    return objetivo - puntos[ganador]; // gana el chico
  }
  return objetivo - Math.max(puntos[0], puntos[1]) + 6;
}

/** Puntos del truco según el nivel aceptado: sin cantar 1, truco 2, retruco 3, vale cuatro 4. */
export function valorTruco(nivel: NivelTruco): number {
  return nivel === 0 ? 1 : nivel + 1;
}

/**
 * Ganador de la mano según las rondas (REGLAS 3.2), o null si todavía no está definida.
 * - Quien gana dos rondas gana.
 * - Primera parda: define la segunda; si también es parda, la tercera; tres pardas, gana el mano.
 * - Quien ganó primera gana si después hay parda.
 */
export function ganadorPorRondas(rondas: readonly Ronda[], jugadorMano: Jugador): Jugador | null {
  const res = rondas.map((r) => r.resultado).filter((x): x is Jugador | 'parda' => x !== null);
  const [r1, r2, r3] = res;
  if (r1 === undefined || r2 === undefined) return null;

  if (r1 === 'parda') {
    if (r2 !== 'parda') return r2;
    if (r3 === undefined) return null;
    return r3 === 'parda' ? jugadorMano : r3;
  }
  // r1 lo ganó alguien
  if (r2 === r1 || r2 === 'parda') return r1;
  // 1 a 1
  if (r3 === undefined) return null;
  return r3 === 'parda' ? r1 : r3;
}
