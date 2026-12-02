// Online, el servidor manda lo que ves desde TU silla (puede ser la 0 o la 1). La mesa está hecha
// para que vos seas siempre el jugador 0 y el rival el 1, así que acá:
// 1. se "gira" la vista para que vos quedes en la silla 0 (las acciones no dicen de qué silla son,
//    así que se mandan al servidor tal cual);
// 2. se arma un "partido aparente": todo lo público, tus cartas, y cartas tapadas en lugar de las
//    del rival. Alcanza para las voces, los sonidos y los textos de la mesa; las reglas las aplica
//    el servidor.
import { otro, type Carta, type Jugador, type Partido, type ResumenMano, type VistaJugador } from '../motor';

const g = (j: Jugador | null | undefined, girar: boolean): Jugador | null =>
  j === null || j === undefined ? null : girar ? otro(j) : j;
const par = <T>(a: [T, T], girar: boolean): [T, T] => (girar ? [a[1], a[0]] : [a[0], a[1]]);

/** La misma vista, vista como si estuvieras en la silla 0. */
export function girarVista(v: VistaJugador): VistaJugador {
  const s = v.yo === 1;
  if (!s) return v;
  const r: ResumenMano | null = v.resumen
    ? {
        ...v.resumen,
        ganadorTruco: g(v.resumen.ganadorTruco, s)!,
        envido: v.resumen.envido ? { ...v.resumen.envido, ganador: g(v.resumen.envido.ganador, s)! } : null,
        flor: v.resumen.flor ? { ...v.resumen.flor, ganador: g(v.resumen.flor.ganador, s)! } : null,
        sancion: v.resumen.sancion ? { ...v.resumen.sancion, jugador: g(v.resumen.sancion.jugador, s)! } : null,
        sancionAlMostrar: v.resumen.sancionAlMostrar ? { ...v.resumen.sancionAlMostrar, jugador: g(v.resumen.sancionAlMostrar.jugador, s)! } : null,
        anotados: par(v.resumen.anotados, s),
        chicoGanadoPor: g(v.resumen.chicoGanadoPor, s),
      }
    : null;
  return {
    ...v,
    yo: 0,
    actua: g(v.actua, s),
    puntos: par(v.puntos, s),
    chicos: par(v.chicos, s),
    ganadorPartido: g(v.ganadorPartido, s),
    jugadorMano: g(v.jugadorMano, s)!,
    rondas: v.rondas.map((ro) => ({
      empieza: g(ro.empieza, s)!,
      cartas: par(ro.cartas, s),
      resultado: ro.resultado === 'parda' || ro.resultado === null ? ro.resultado : g(ro.resultado, s),
    })),
    envido: { ...v.envido, ultimoCantor: g(v.envido.ultimoCantor, s), declaraciones: par(v.envido.declaraciones, s), ganador: g(v.envido.ganador, s) },
    flor: { ...v.flor, cantor: g(v.flor.cantor, s), ultimoCantor: g(v.flor.ultimoCantor, s) },
    truco: {
      ...v.truco,
      quieroDe: g(v.truco.quieroDe, s),
      pendiente: v.truco.pendiente ? { ...v.truco.pendiente, cantor: g(v.truco.pendiente.cantor, s)! } : null,
      enEspera: g(v.truco.enEspera, s),
    },
    mostradas: par(v.mostradas, s),
    mostroVoluntariamente: par(v.mostroVoluntariamente, s),
    historial: v.historial.map((e) => ({ ...e, jugador: g(e.jugador, s)! })),
    resumen: r,
  };
}

/** Una carta tapada: ocupa el lugar de las que el rival tiene en la mano (nunca se muestra). */
const TAPADA = { numero: 4, palo: 'oro' } as Carta;

/** Partido armado con tu vista (ya girada: vos sos el 0), para la mesa. */
export function partidoDesdeVista(v: VistaJugador): Partido {
  const jugadasDelRival = v.rondas.map((r) => r.cartas[1]).filter((c): c is Carta => c !== null);
  const enManoRival = Array.from({ length: v.cartasEnManoDelRival }, () => TAPADA);
  return {
    config: v.config,
    rng: [0, 0, 0, 1],
    puntos: v.puntos,
    chicos: v.chicos,
    repartidor: otro(v.jugadorMano),
    ganador: v.ganadorPartido,
    manoActual: {
      numero: v.numeroDeMano,
      jugadorMano: v.jugadorMano,
      cartasIniciales: [v.misCartasIniciales, v.mostradas[1].length === 3 ? v.mostradas[1] : [...jugadasDelRival, ...enManoRival]],
      enMano: [v.misCartas, enManoRival],
      rondas: v.rondas,
      turno: v.actua ?? v.jugadorMano,
      envido: { ...v.envido, estado: v.envido.estado as Partido['manoActual']['envido']['estado'], porMazo: v.resumen?.envido?.porMazo ?? false },
      flor: { ...v.flor, estado: v.flor.estado as Partido['manoActual']['flor']['estado'], querida: v.resumen?.flor?.querida ?? false, ganador: v.resumen?.flor?.ganador ?? null, puntos: v.resumen?.flor?.puntos ?? 0 },
      truco: v.truco,
      mostradas: v.mostradas,
      mostroVoluntariamente: v.mostroVoluntariamente,
      historial: v.historial,
      resumen: v.resumen,
    },
  };
}
