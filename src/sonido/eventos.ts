// Qué suena con cada jugada (Fase 4). Puro y testeable: la reproducción vive en motor.ts.
// Los efectos acompañan los niveles de la Fase 3: una carta común suena suave, un bravo que mata
// da un golpe seco, ganar la mano da un golpe más fuerte.
import { jerarquia, type Accion, type Jugador, type Partido } from '../motor';
import type { Evento } from '../mesa/efectos';

export type IdEfecto = 'barajar' | 'deslizar' | 'golpe' | 'golpeFuerte' | 'golpeMesa' | 'fosforo' | 'fosforos';

export interface Sonido {
  id: IdEfecto;
  /** Volumen relativo dentro del canal de efectos (0 a 1). */
  volumen: number;
}

export function sonidosDeJugada(antes: Partido, despues: Partido, _j: Jugador, accion: Accion, evento: Evento | null): Sonido[] {
  const sonidos: Sonido[] = [];
  if (accion.tipo === 'repartir') return [{ id: 'barajar', volumen: 0.9 }];

  if (accion.tipo === 'jugarCarta') {
    const bravo = jerarquia(accion.carta) >= 11;
    if (evento?.rondaDefinida !== null && evento?.rondaDefinida !== undefined && bravo) {
      sonidos.push({ id: 'golpe', volumen: 1 }); // el ancho que mata, golpe seco en la madera
    } else {
      sonidos.push({ id: 'deslizar', volumen: bravo ? 0.9 : 0.6 });
    }
  }

  // Al terminar la mano: golpe fuerte si fue grande, y los fósforos que se anotan.
  const r = despues.manoActual.resumen;
  if (r && !antes.manoActual.resumen) {
    // Nivel 4 (retruco, vale cuatro, falta envido, flor): un puñetazo en la mesa.
    if (evento && evento.nivel === 4) sonidos.push({ id: 'golpeMesa', volumen: 1 });
    else if (evento && evento.nivel === 3) sonidos.push({ id: 'golpeFuerte', volumen: 0.7 });
    const fosforos = sonidoDeFosforos(r.anotados[0] + r.anotados[1]);
    if (fosforos) sonidos.push(fosforos);
  }
  return sonidos;
}

/** Pocos puntos: cae un fósforo. Muchos (4 o más): caen varios palitos juntos. */
export function sonidoDeFosforos(anotados: number): Sonido | null {
  if (anotados <= 0) return null;
  if (anotados >= 4) return { id: 'fosforos', volumen: Math.min(1, 0.6 + anotados * 0.03) };
  return { id: 'fosforo', volumen: 0.6 + anotados * 0.1 };
}
