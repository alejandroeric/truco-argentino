// Lo que ve un jugador desde su silla: nunca las cartas que el rival tiene en la mano,
// ni la semilla de la mezcla. La IA y la interfaz reciben solo esto.
import type { Carta } from './cartas';
import { accionesLegales, fase, quienActua } from './partido';
import type {
  Accion,
  CantoEnvido,
  Config,
  Declaracion,
  EstadoTruco,
  EventoPublico,
  Fase,
  Jugador,
  NivelFlor,
  Partido,
  ResumenMano,
  Ronda,
} from './tipos';

export interface VistaJugador {
  yo: Jugador;
  config: Config;
  fase: Fase;
  actua: Jugador | null;
  puntos: [number, number];
  chicos: [number, number];
  ganadorPartido: Jugador | null;
  numeroDeMano: number;
  jugadorMano: Jugador;
  misCartas: Carta[];
  misCartasIniciales: Carta[];
  cartasEnManoDelRival: number;
  rondas: Ronda[];
  envido: {
    estado: string;
    cantos: CantoEnvido[];
    ultimoCantor: Jugador | null;
    querido: boolean;
    declaraciones: [Declaracion | null, Declaracion | null];
    ganador: Jugador | null;
    puntos: number;
  };
  flor: { estado: string; nivel: NivelFlor; cantor: Jugador | null; ultimoCantor: Jugador | null };
  truco: EstadoTruco;
  mostradas: [Carta[], Carta[]];
  mostroVoluntariamente: [boolean, boolean];
  historial: EventoPublico[];
  resumen: ResumenMano | null;
  acciones: Accion[];
}

export function vistaDelJugador(p: Partido, yo: Jugador): VistaJugador {
  const m = p.manoActual;
  const copia = structuredClone(m);
  return {
    yo,
    config: { ...p.config },
    fase: fase(p),
    actua: quienActua(p),
    puntos: [...p.puntos],
    chicos: [...p.chicos],
    ganadorPartido: p.ganador,
    numeroDeMano: m.numero,
    jugadorMano: m.jugadorMano,
    misCartas: copia.enMano[yo],
    misCartasIniciales: copia.cartasIniciales[yo],
    cartasEnManoDelRival: m.enMano[yo === 0 ? 1 : 0].length,
    rondas: copia.rondas,
    envido: {
      estado: m.envido.estado,
      cantos: [...m.envido.cantos],
      ultimoCantor: m.envido.ultimoCantor,
      querido: m.envido.querido,
      declaraciones: copia.envido.declaraciones,
      ganador: m.envido.ganador,
      puntos: m.envido.puntos,
    },
    flor: { estado: m.flor.estado, nivel: m.flor.nivel, cantor: m.flor.cantor, ultimoCantor: m.flor.ultimoCantor },
    truco: copia.truco,
    mostradas: copia.mostradas,
    mostroVoluntariamente: copia.mostroVoluntariamente,
    historial: copia.historial,
    resumen: copia.resumen,
    acciones: accionesLegales(p, yo),
  };
}
