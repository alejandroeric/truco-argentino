import type { Carta } from './cartas';
import type { EstadoRng } from './mezcla';

/** Jugador 0 y jugador 1. En la app, 0 sos vos y 1 es el rival. */
export type Jugador = 0 | 1;
export const otro = (j: Jugador): Jugador => (j === 0 ? 1 : 0);
export const JUGADORES: readonly Jugador[] = [0, 1];

export interface Config {
  puntosPorChico: 15 | 30;
  conFlor: boolean;
  /** Partido a 1 chico o al mejor de 3 (si falta, 3: así las partidas viejas y el online siguen igual). */
  chicos?: 1 | 3;
}

/** Chicos necesarios para ganar el partido al mejor de 3 (REGLAS 2.1). */
export const CHICOS_PARA_GANAR = 2;

/** Chicos que hay que ganar según la configuración: 1 si es a un chico, 2 si es al mejor de 3. */
export function chicosParaGanar(config: Config): number {
  return config.chicos === 1 ? 1 : CHICOS_PARA_GANAR;
}

export type CantoEnvido = 'envido' | 'realEnvido' | 'faltaEnvido';
export type Declaracion = { tipo: 'puntos'; puntos: number } | { tipo: 'sonBuenas' };

export interface EstadoEnvido {
  /** sinCantar: nadie cantó. pendiente: espera respuesta. declarando: querido, se declaran puntos.
   *  resuelto: ya hay ganador. anulado: la flor lo anuló. */
  estado: 'sinCantar' | 'pendiente' | 'declarando' | 'resuelto' | 'anulado';
  cantos: CantoEnvido[];
  ultimoCantor: Jugador | null;
  querido: boolean;
  declaraciones: [Declaracion | null, Declaracion | null];
  /** Quién cobra los puntos del envido (si está resuelto). */
  ganador: Jugador | null;
  puntos: number;
  /** El envido se cerró porque alguien se fue al mazo con el período abierto (REGLAS 7). */
  porMazo: boolean;
}

export type NivelFlor = 'flor' | 'contraflor' | 'contraflorAlResto';

export interface EstadoFlor {
  estado: 'sinCantar' | 'pendiente' | 'resuelta';
  nivel: NivelFlor;
  /** Quién cantó la flor primero. */
  cantor: Jugador | null;
  ultimoCantor: Jugador | null;
  querida: boolean;
  ganador: Jugador | null;
  puntos: number;
}

export type NivelTruco = 0 | 1 | 2 | 3; // 0 sin cantar, 1 truco, 2 retruco, 3 vale cuatro

export interface EstadoTruco {
  /** Nivel aceptado. */
  nivel: NivelTruco;
  /** Quién tiene "el quiero" (puede subir). null si nadie cantó todavía. */
  quieroDe: Jugador | null;
  pendiente: { nivel: 1 | 2 | 3; cantor: Jugador } | null;
  /** Truco cantado junto con el envido ("envido y truco"): queda en espera hasta que se cierra
   *  el envido y ahí pasa a estar pendiente (REGLAS 4.8). */
  enEspera: Jugador | null;
}

export interface Ronda {
  empieza: Jugador;
  cartas: [Carta | null, Carta | null];
  resultado: Jugador | 'parda' | null;
}

export type MotivoFin = 'rondas' | 'noQuieroTruco' | 'mazo' | 'envidoDefineChico';

export interface Sancion {
  jugador: Jugador;
  motivo: 'ganadorNoJustifica' | 'perdedorMintio';
  declarado: number;
}

export interface ResumenMano {
  motivo: MotivoFin;
  ganadorTruco: Jugador;
  puntosTruco: number;
  envido: { ganador: Jugador; puntos: number; querido: boolean; porMazo: boolean } | null;
  flor: { ganador: Jugador; puntos: number; nivel: NivelFlor; querida: boolean } | null;
  sancion: Sancion | null;
  /** Puntos realmente anotados en esta mano (después de sanciones y topes). */
  anotados: [number, number];
  /** Si esta mano cerró un chico, quién lo ganó. */
  chicoGanadoPor: Jugador | null;
  /** Sanción 4.6.9 aplicada porque alguien mostró sus cartas al final y probó que mintió. */
  sancionAlMostrar: Sancion | null;
}

/** Lo que se ve y se escucha en la mesa: cada acción de cada jugador, en orden. */
export interface EventoPublico {
  jugador: Jugador;
  accion: Accion;
}

export interface Mano {
  numero: number;
  /** El jugador que es mano (juega y declara primero). El otro es pie y repartió. */
  jugadorMano: Jugador;
  cartasIniciales: [Carta[], Carta[]];
  enMano: [Carta[], Carta[]];
  rondas: Ronda[];
  /** A quién le toca jugar carta. */
  turno: Jugador;
  envido: EstadoEnvido;
  flor: EstadoFlor;
  truco: EstadoTruco;
  /** Cartas que la app muestra al final (envido o flor ganadora, o "mostrar cartas"). */
  mostradas: [Carta[], Carta[]];
  /** Quién usó "Mostrar cartas" al final de la mano para boquear. */
  mostroVoluntariamente: [boolean, boolean];
  /** Historial público de la mano. */
  historial: EventoPublico[];
  resumen: ResumenMano | null;
}

export interface Partido {
  config: Config;
  rng: EstadoRng;
  /** Puntos del chico actual. */
  puntos: [number, number];
  chicos: [number, number];
  repartidor: Jugador;
  manoActual: Mano;
  ganador: Jugador | null;
}

export type Accion =
  | { tipo: 'jugarCarta'; carta: Carta }
  | { tipo: 'cantarEnvido'; canto: CantoEnvido }
  | { tipo: 'cantarTruco' }
  /** "Envido y truco" (o real envido / falta envido y truco) de una vez (REGLAS 4.8). */
  | { tipo: 'cantarEnvidoYTruco'; canto: CantoEnvido }
  | { tipo: 'cantarFlor' }
  | { tipo: 'contraflor' }
  | { tipo: 'contraflorAlResto' }
  | { tipo: 'quiero' }
  | { tipo: 'noQuiero' }
  | { tipo: 'declararEnvido'; puntos: number }
  | { tipo: 'sonBuenas' }
  | { tipo: 'irseAlMazo' }
  | { tipo: 'mostrarCartas' }
  | { tipo: 'repartir' };

export type Fase =
  | 'jugando'
  | 'respondiendoTruco'
  | 'respondiendoEnvido'
  | 'declarandoEnvido'
  | 'respondiendoFlor'
  | 'manoTerminada'
  | 'partidoTerminado';
