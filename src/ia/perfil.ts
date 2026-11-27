// Memoria del partido: qué aprendió la IA del rival (comportamiento, nunca cartas de manos
// pasadas) y qué imagen dio ella. Se actualiza al final de cada mano.
import { otro, puntosDeEnvido, type Carta, type VistaJugador, idCarta } from '../motor';
import { potencia } from './fuerza';
import { interpretarHistorial, cantoTruco } from './historial';
import { probGanarChico } from './marcador';
import type { EstadoEmocional, Habilidades, MemoriaIA, Personalidad } from './tipos';

/** Una mano con potencia menor a esto (dos mejores cartas) no justifica cantar truco. */
export const POTENCIA_DE_MENTIRA = 18;
/** Cantar o subir el envido con menos de esto es mentir. */
export const ENVIDO_DE_MENTIRA = 25;

export function crearMemoria(): MemoriaIA {
  return {
    perfil: {
      manosObservadas: 0,
      manosConTruco: 0,
      trucoVerificados: 0,
      trucoMentiras: 0,
      envidoVerificados: 0,
      envidoMentiras: 0,
      declaracionesVerificadas: 0,
      declaracionesFalsas: 0,
      pescas: 0,
      trucoNoQuiso: 0,
      trucoRespondio: 0,
      envidoNoQuiso: 0,
      envidoRespondio: 0,
      resultados: [],
      calienteManos: 0,
    },
    imagen: { mentirasDescubiertas: 0, verdadesMostradas: 0, pescasVistas: 0 },
    picado: 0,
    picadoActuado: 0,
    ultimaManoAprendida: 0,
  };
}

/** Estado del rival según el marcador y lo que acaba de pasar (solo el Taita lo lee). */
export function estadoEmocional(v: VistaJugador, mem: MemoriaIA): EstadoEmocional {
  const el = otro(v.yo);
  if (mem.perfil.calienteManos > 0) return 'caliente';
  const pRival = probGanarChico(v.puntos[el], v.puntos[v.yo], v.config.puntosPorChico);
  if (pRival < 0.25) return 'desesperado';
  if (pRival > 0.8) return 'comodo';
  const ultimas = mem.perfil.resultados.slice(-3);
  if (ultimas.length === 3 && ultimas.every((r) => r > 0)) return 'confiado';
  return 'neutral';
}

const MULTIPLICADOR_EMOCIONAL: Record<EstadoEmocional, number> = {
  neutral: 1,
  desesperado: 1.3,
  caliente: 1.25,
  comodo: 0.7,
  confiado: 1.1,
};

/** Cuánto cree la IA que el rival miente cuando canta truco. */
export function tasaMentiraTruco(v: VistaJugador, mem: MemoriaIA, hab: Habilidades, pers: Personalidad): number {
  const p = mem.perfil;
  if (hab.perfil === 'no') return 0.25;
  if (hab.perfil === 'simple') return (p.trucoMentiras + 0.25 * 4) / (p.trucoVerificados + 4);
  // Completo: arranca desconfiando y ajusta con evidencia, sin bajar nunca de un mínimo.
  const minimo = 0.15 + pers.desconfianzaExtra;
  let tasa = (p.trucoMentiras + 0.28 * 4) / (p.trucoVerificados + 4);
  if (hab.apurar && p.manosObservadas >= 3) {
    // Detectar que lo apuran: quien canta truco en casi todas las manos no puede tener siempre.
    const frecuencia = p.manosConTruco / p.manosObservadas;
    if (frecuencia > 0.5) tasa = Math.max(tasa, 0.25 + 0.6 * (frecuencia - 0.5));
  }
  if (hab.estadoEmocional) tasa *= MULTIPLICADOR_EMOCIONAL[estadoEmocional(v, mem)];
  return Math.min(0.85, Math.max(minimo, tasa));
}

/** Cuánto cree la IA que el rival miente en el envido (cantos y declaraciones). */
export function tasaMentiraEnvido(v: VistaJugador, mem: MemoriaIA, hab: Habilidades, pers: Personalidad): number {
  const p = mem.perfil;
  if (hab.perfil === 'no') return 0.2;
  const mentiras = p.envidoMentiras + p.declaracionesFalsas;
  const verificados = p.envidoVerificados + p.declaracionesVerificadas;
  if (hab.perfil === 'simple') return (mentiras + 0.2 * 4) / (verificados + 4);
  const minimo = 0.12 + pers.desconfianzaExtra;
  let tasa = (mentiras + 0.22 * 4) / (verificados + 4);
  if (hab.estadoEmocional) tasa *= MULTIPLICADOR_EMOCIONAL[estadoEmocional(v, mem)];
  return Math.min(0.8, Math.max(minimo, tasa));
}

function cartasVisiblesDe(v: VistaJugador, j: 0 | 1): Carta[] {
  const vistas = new Map<string, Carta>();
  for (const r of v.rondas) {
    const c = r.cartas[j];
    if (c) vistas.set(idCarta(c), c);
  }
  for (const c of v.mostradas[j]) vistas.set(idCarta(c), c);
  if (j === v.yo) for (const c of v.misCartasIniciales) vistas.set(idCarta(c), c);
  return [...vistas.values()];
}

/** ¿El rival vio las tres cartas de la IA? (las jugó todas o las mostró) */
function rivalVioMisCartas(v: VistaJugador): boolean {
  const jugadas = v.rondas.filter((r) => r.cartas[v.yo] !== null).length;
  return jugadas === 3 || v.mostradas[v.yo].length === 3;
}

/**
 * Aprende de una mano terminada (vista final, después de que cada uno mostró o no).
 * Devuelve una memoria nueva.
 */
export function aprender(
  memoria: MemoriaIA,
  v: VistaJugador,
  hab: Habilidades,
  pers: Personalidad,
  /** Número al azar entre 0 y 1, del generador de la IA. */
  azar: number,
): MemoriaIA {
  if (!v.resumen || memoria.ultimaManoAprendida >= v.numeroDeMano) return memoria;
  const mem = structuredClone(memoria);
  mem.ultimaManoAprendida = v.numeroDeMano;
  const yo = v.yo;
  const el = otro(yo);
  const p = mem.perfil;
  const hechos = interpretarHistorial(v.historial);
  p.manosObservadas += 1;
  if (cantoTruco(hechos, el)) p.manosConTruco += 1;

  // Verificación: la mentira solo se prueba viendo las tres cartas del rival; la honestidad
  // también se prueba si las cartas que se vieron ya alcanzan para justificar el canto.
  const delRival = cartasVisiblesDe(v, el);
  let rivalMintioEnTruco = false;
  if (delRival.length < 3 && cantoTruco(hechos, el) && potencia(delRival) >= POTENCIA_DE_MENTIRA) {
    p.trucoVerificados += 1;
  }
  if (delRival.length === 3) {
    if (cantoTruco(hechos, el)) {
      p.trucoVerificados += 1;
      if (potencia(delRival) < POTENCIA_DE_MENTIRA) {
        p.trucoMentiras += 1;
        rivalMintioEnTruco = true;
      }
    }
    const envidoReal = puntosDeEnvido(delRival);
    if (hechos.some((h) => h.tipo === 'cantaEnvido' && h.jugador === el)) {
      p.envidoVerificados += 1;
      if (envidoReal < ENVIDO_DE_MENTIRA) p.envidoMentiras += 1;
    }
    const d = v.envido.declaraciones[el];
    if (d?.tipo === 'puntos') {
      p.declaracionesVerificadas += 1;
      if (d.puntos !== envidoReal) p.declaracionesFalsas += 1;
    }
  }

  // Cómo responde el rival a los cantos de la IA.
  for (const h of hechos) {
    if (h.jugador !== el) continue;
    if (h.tipo === 'noQuiereTruco' || h.tipo === 'quiereTruco' || (h.tipo === 'cantaTruco' && h.nivel > 1)) {
      p.trucoRespondio += 1;
      if (h.tipo === 'noQuiereTruco') p.trucoNoQuiso += 1;
    }
    if (h.tipo === 'noQuiereEnvido' || h.tipo === 'quiereEnvido' || (h.tipo === 'cantaEnvido' && h.esSubida)) {
      p.envidoRespondio += 1;
      if (h.tipo === 'noQuiereEnvido') p.envidoNoQuiso += 1;
    }
  }

  // Pesca del rival: siendo mano jugó callado y después subió un envido.
  const primerHechoDelRival = hechos.find((h) => h.jugador === el);
  const subioEnvido = hechos.filter((h) => h.tipo === 'cantaEnvido').length >= 2 && hechos.some((h) => h.tipo === 'cantaEnvido' && h.jugador === el);
  if (v.jugadorMano === el && primerHechoDelRival?.tipo === 'juegaCarta' && subioEnvido) p.pescas += 1;

  // Resultado de la mano para el rival y su "calentura".
  const neto = v.resumen.anotados[el] - v.resumen.anotados[yo];
  p.resultados = [...p.resultados, neto].slice(-5);
  const loBoqueamos = v.mostroVoluntariamente[yo];
  if (neto <= -4 || loBoqueamos) p.calienteManos = 2;
  else if (p.calienteManos > 0) p.calienteManos -= 1;

  // ¿Le mostraron a la IA que le mintieron y le ganaron? Se pica.
  const meBoquearon = v.mostroVoluntariamente[el] && rivalMintioEnTruco && neto > 0;
  if (meBoquearon && hab.picarse !== 'actuado' && azar < 0.5 + pers.picabilidad / 2) {
    mem.picado = hab.picarse === 'real' ? 3 : 2;
  } else if (mem.picado > 0) {
    mem.picado -= 1;
  }
  if (meBoquearon) mem.picadoActuado = 2;
  else if (mem.picadoActuado > 0) mem.picadoActuado -= 1;

  // Imagen propia: qué vio el rival de la IA. Se va olvidando de a poco.
  const im = mem.imagen;
  im.mentirasDescubiertas *= 0.85;
  im.verdadesMostradas *= 0.85;
  im.pescasVistas *= 0.85;
  if (rivalVioMisCartas(v) && cantoTruco(hechos, yo)) {
    if (potencia(cartasVisiblesDe(v, yo)) < POTENCIA_DE_MENTIRA) im.mentirasDescubiertas += 1;
    else im.verdadesMostradas += 1;
  }
  const primerHechoMio = hechos.find((h) => h.jugador === yo);
  const yoSubiEnvido = hechos.filter((h) => h.tipo === 'cantaEnvido').length >= 2 && hechos.some((h) => h.tipo === 'cantaEnvido' && h.jugador === yo);
  if (v.jugadorMano === yo && primerHechoMio?.tipo === 'juegaCarta' && yoSubiEnvido) im.pescasVistas += 1;

  return mem;
}
