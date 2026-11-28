// Niveles de efecto (DISENO.md 9, skill game-feel): cada jugada tiene un nivel y el drama crece
// con lo que está en juego. Esta parte es pura y se testea; la animación vive en la mesa.
import { jerarquia, type Accion, type Jugador, type Partido } from '../motor';

export type Nivel = 1 | 2 | 3 | 4;

export interface Evento {
  nivel: Nivel;
  /** Ronda que se acaba de definir (para marcar la carta ganadora), si hubo. */
  rondaDefinida: number | null;
}

/** La carta es un bravo: 1 de espada, 1 de basto, 7 de espada o 7 de oro. */
const esBravo = (accion: Accion): boolean => accion.tipo === 'jugarCarta' && jerarquia(accion.carta) >= 11;

export function nivelDeEvento(antes: Partido, despues: Partido, _j: Jugador, accion: Accion): Evento | null {
  if (accion.tipo === 'repartir' || accion.tipo === 'mostrarCartas') return null;
  const ma = antes.manoActual;
  const md = despues.manoActual;
  let nivel: Nivel = 1;
  let rondaDefinida: number | null = null;

  if (accion.tipo === 'jugarCarta') {
    const indice = ma.rondas.length - 1;
    if (md.rondas[indice]?.resultado !== null && md.rondas[indice]?.resultado !== undefined) {
      rondaDefinida = indice;
      nivel = 2; // ganar una ronda
    }
    if (esBravo(accion) && rondaDefinida !== null) nivel = 2; // matar con un bravo
  }

  if (accion.tipo === 'quiero') {
    if (ma.flor.estado === 'pendiente') nivel = 4; // contraflor querida
    else if (ma.envido.estado === 'pendiente') nivel = ma.envido.cantos.includes('faltaEnvido') ? 4 : 1;
    else if (ma.truco.pendiente) nivel = ma.truco.pendiente.nivel >= 2 ? 3 : 2; // retruco o vale cuatro : truco
  }

  // Terminar la mano pesa más que cualquier jugada suelta; el partido, todavía más.
  if (!ma.resumen && md.resumen) nivel = Math.max(nivel, 3) as Nivel;
  if (antes.ganador === null && despues.ganador !== null) nivel = 4;

  return { nivel, rondaDefinida };
}

/** ¿El envido o la flor de esta mano merece la revelación de a una carta? (DISENO.md 6.5) */
export function mereceRevelacion(p: Partido): boolean {
  const m = p.manoActual;
  if (!m.resumen) return false;
  const env = m.resumen.envido;
  if (env?.querido && (m.envido.cantos.includes('faltaEnvido') || env.puntos >= 5)) return true;
  const flor = m.resumen.flor;
  return flor?.querida === true;
}
