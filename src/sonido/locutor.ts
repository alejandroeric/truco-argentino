// Qué dice cada personaje en la mesa (Fase 4e). Puro y testeable: la Mesa lo llama después de
// cada jugada y reproduce lo que devuelve.
// - Cada canto suena con la voz de quien lo canta (también el tuyo, con tu personaje).
// - El rival dice frases en los momentos del guion: más o menos una de cada tres veces, nunca en
//   dos momentos seguidos y nunca la misma frase dos veces en un partido.
// - El rival a veces canta con un verso (uno de cada cuatro cantos), elegido SIN mirar sus cartas.
import { aplicarAccion, fase, jerarquia, otro, type Accion, type Jugador, type Partido } from '../motor';
import {
  archivoCanto,
  archivoFrase,
  archivoNumero,
  PERSONAJES,
  versosPara,
  type ContextoVerso,
  type IdCanto,
  type Momento,
  type Verso,
} from './guion';
import type { IdRetrato } from '../arte/catalogo';

/** Lo que se dice: el archivo de voz (sin extensión) y el texto del globo. */
export interface Dicho {
  quien: Jugador;
  archivo: string;
  texto: string;
}

/** La grabación del canto que corresponde a una acción, o null si la acción no se dice en voz alta. */
export function cantoDeAccion(antes: Partido, accion: Accion): IdCanto | `numero-${number}` | null {
  const m = antes.manoActual;
  switch (accion.tipo) {
    case 'cantarEnvido':
      return accion.canto;
    case 'cantarEnvidoYTruco':
      return `${accion.canto}YTruco` as IdCanto;
    case 'cantarTruco': {
      const nivel = m.truco.pendiente ? m.truco.pendiente.nivel + 1 : m.truco.nivel + 1;
      return nivel === 1 ? 'truco' : nivel === 2 ? 'retruco' : 'valeCuatro';
    }
    case 'cantarFlor':
      return 'flor';
    case 'contraflor':
      return 'contraflor';
    case 'contraflorAlResto':
      return 'contraflorAlResto';
    case 'quiero':
      return m.flor.estado === 'pendiente' ? 'conFlorQuiero' : 'quiero';
    case 'noQuiero':
      return m.flor.estado === 'pendiente' ? 'conFlorMeAchico' : 'noQuiero';
    case 'sonBuenas':
      return 'sonBuenas';
    case 'declararEnvido':
      return `numero-${accion.puntos}`;
    case 'irseAlMazo':
      return 'mazo';
    default:
      return null;
  }
}

/** El canto de una acción visto como "canto con verso" (para buscar versos), o null. */
export function cantoConVerso(antes: Partido, accion: Accion): Verso['canto'] | null {
  const c = cantoDeAccion(antes, accion);
  if (c === 'envido' || c === 'realEnvido' || c === 'faltaEnvido' || c === 'faltaEnvidoYTruco') return c;
  if (c === 'truco' || c === 'retruco' || c === 'valeCuatro' || c === 'flor' || c === 'contraflorAlResto' || c === 'mazo') return c;
  return null;
}

export function contextoVerso(antes: Partido, j: Jugador, oyenteEsMujer: boolean, accion?: Accion): ContextoVerso {
  const m = antes.manoActual;
  return {
    oyenteEsMujer,
    respondeTruco: m.truco.pendiente !== null && m.truco.pendiente.cantor !== j,
    rivalJugoUnAs: m.rondas.some((r) => r.cartas[otro(j)]?.numero === 1),
    respondeEnvido: m.envido.estado === 'pendiente' && m.envido.ultimoCantor !== j,
    anchoDeEspada: accion?.tipo === 'jugarCarta' && accion.carta.numero === 1 && accion.carta.palo === 'espada',
  };
}

/** Abre la ronda con una carta brava (un ancho o un siete bravo): momento de "Tomá, matá esa si podés". */
export function esTiraBrava(antes: Partido, j: Jugador, accion: Accion): boolean {
  if (accion.tipo !== 'jugarCarta') return false;
  const ronda = antes.manoActual.rondas[antes.manoActual.rondas.length - 1]!;
  return ronda.cartas[otro(j)] === null && jerarquia(accion.carta) >= 11;
}

/** La jugada gana la ronda: la carta jugada cierra la ronda y la gana quien la jugó. */
function ganaRonda(antes: Partido, despues: Partido, j: Jugador, accion: Accion): boolean {
  if (accion.tipo !== 'jugarCarta') return false;
  const i = antes.manoActual.rondas.length - 1;
  const ronda = (despues.manoActual.rondas[i] ?? null);
  return ronda?.resultado === j && antes.manoActual.rondas[i]!.cartas[otro(j)] !== null;
}

/**
 * Los momentos del guion que esta jugada le da a `quien` (el que habla), de más a menos importante.
 * Solo mira lo que ve todo el mundo.
 */
export function momentosDe(antes: Partido, despues: Partido, actor: Jugador, accion: Accion, quien: Jugador): Momento[] {
  const momentos: Momento[] = [];
  const el = otro(quien);
  if (despues.ganador !== null && antes.ganador === null) {
    momentos.push(despues.ganador === quien ? 'ganaPartido' : 'pierdePartido');
    return momentos;
  }
  const m = antes.manoActual;
  // El otro responde a un canto de quien habla.
  if (actor === el && (accion.tipo === 'quiero' || accion.tipo === 'noQuiero')) {
    const f = fase(antes);
    const cantoMio =
      (f === 'respondiendoEnvido' && m.envido.ultimoCantor === quien) ||
      (f === 'respondiendoTruco' && m.truco.pendiente?.cantor === quien);
    if (cantoMio && accion.tipo === 'noQuiero') momentos.push('noLeQuieren');
    const grande =
      (f === 'respondiendoTruco' && (m.truco.pendiente?.nivel ?? 0) >= 2) ||
      (f === 'respondiendoEnvido' && m.envido.cantos.includes('faltaEnvido'));
    if (cantoMio && accion.tipo === 'quiero' && grande) momentos.push('leQuieren');
  }
  // Fin de la mano.
  const r = despues.manoActual.resumen;
  if (r && !m.resumen) {
    if (r.anotados[quien] > r.anotados[el]) momentos.push('ganaMano');
    if (r.anotados[quien] < r.anotados[el]) momentos.push('pierdeMano');
    const obj = despues.config.puntosPorChico;
    const cerca = (pts: number): boolean => pts >= obj - 3 && pts < obj;
    if (r.chicoGanadoPor === null) {
      if (cerca(despues.puntos[quien]) && !cerca(antes.puntos[quien])) momentos.push('porGanar');
      if (cerca(despues.puntos[el]) && !cerca(antes.puntos[el])) momentos.push('porPerder');
    }
  }
  return momentos;
}

/** Ritmo de la charla del rival. */
const DESCANSO = 2; // jugadas calladas después de hablar
const GANAS_POR_JUGADA = 0.2;
const GANAS_MAXIMAS = 0.75;

/**
 * Lleva la cuenta de lo dicho en el partido para no repetirse ni hablar de más, y el ritmo de la
 * charla (pedido de Eric, 2026-12-04): una sola cosa por jugada, descanso de 2 jugadas después de
 * hablar, y las ganas de hablar crecen con el silencio. Así no hay ráfagas ni silencios largos.
 */
export class Locutor {
  private usadas = new Set<string>();
  private dichoPorGanar = false;
  private dichoPorPerder = false;
  /** Jugadas seguidas sin que el rival diga nada (empieza "con ganas"). */
  private silencio = DESCANSO;
  /** Lo último que dijo (para no repetirlo seguido cuando ya usó todo). */
  private ultima: string | null = null;

  constructor(
    private readonly azar: () => number,
    /** Probabilidad mínima de cantar con verso cuando no está descansando (1 de cada 3, pedido de Eric). */
    private readonly probVerso = 1 / 3,
  ) {}

  /** Chance de decir algo ahora: 0 mientras descansa; después 20%, 40%, 60%... hasta 75%. */
  ganasDeHablar(): number {
    if (this.silencio < DESCANSO) return 0;
    return Math.min(GANAS_MAXIMAS, GANAS_POR_JUGADA * (this.silencio - DESCANSO + 1));
  }

  /** Cierra una jugada: si el rival habló, empieza el descanso; si no, crecen las ganas. */
  registrarJugada(hablo: boolean): void {
    this.silencio = hablo ? 0 : this.silencio + 1;
  }

  /** La frase del rival para estos momentos, o null si esta vez se calla. */
  frase(retrato: IdRetrato, momentos: readonly Momento[], quien: Jugador): Dicho | null {
    for (const momento of momentos) {
      if (momento === 'porGanar' && this.dichoPorGanar) continue;
      if (momento === 'porPerder' && this.dichoPorPerder) continue;
      const siempre = momento === 'sentarse' || momento === 'ganaPartido' || momento === 'pierdePartido';
      if (!siempre && this.azar() >= this.ganasDeHablar()) continue;
      const todas = PERSONAJES[retrato].frases[momento].map((texto, i) => ({ texto, archivo: archivoFrase(momento, i) }));
      let opciones = todas.filter((o) => !this.usadas.has(o.archivo));
      // Si ya dijo todas las de este momento (partido largo), vuelve a usarlas, sin repetir la última.
      if (opciones.length === 0) opciones = todas.filter((o) => o.archivo !== this.ultima);
      if (opciones.length === 0) continue;
      const elegida = opciones[Math.floor(this.azar() * opciones.length)]!;
      this.usadas.add(elegida.archivo);
      this.ultima = elegida.archivo;
      if (momento === 'porGanar') this.dichoPorGanar = true;
      if (momento === 'porPerder') this.dichoPorPerder = true;
      return { quien, ...elegida };
    }
    return null;
  }

  /** Para el rival: a veces canta con un verso. Nunca mira las cartas: solo la jugada y el azar. */
  versoDeLaIA(antes: Partido, j: Jugador, accion: Accion, oyenteEsMujer: boolean, despues?: Partido): Dicho | null {
    const canto =
      despues && esCartaQueMata(antes, despues, j, accion)
        ? 'ganaRonda'
        : esTiraBrava(antes, j, accion)
          ? 'tiraBrava'
          : cantoConVerso(antes, accion);
    if (!canto) return null;
    // La flor se canta SIEMPRE con verso (pedido de Eric); lo demás, según el ritmo de la charla.
    const siempre = canto === 'flor';
    if (!siempre && (this.silencio < DESCANSO || this.azar() >= Math.max(this.probVerso, this.ganasDeHablar()))) return null;
    const posibles = versosPara(canto, contextoVerso(antes, j, oyenteEsMujer, accion));
    let opciones = posibles.filter((v) => !this.usadas.has(`verso-${v.id}`));
    if (opciones.length === 0) opciones = posibles.filter((v) => `verso-${v.id}` !== this.ultima);
    if (opciones.length === 0) return null;
    const v = opciones[Math.floor(this.azar() * opciones.length)]!;
    this.usadas.add(`verso-${v.id}`);
    this.ultima = `verso-${v.id}`;
    return { quien: j, archivo: v.archivo, texto: v.texto };
  }

  /**
   * Para vos: los versos que podés decir con esta jugada (los ya dichos en el partido no salen).
   * Con una carta: el remate si abrís la ronda con una brava, o "¡Tomá!" si la carta gana la ronda.
   */
  versosDisponibles(antes: Partido, j: Jugador, accion: Accion, oyenteEsMujer: boolean): { id: string; texto: string; archivo: string }[] {
    const canto = accion.tipo === 'jugarCarta' ? remateDeCarta(antes, j, accion) : cantoConVerso(antes, accion);
    if (!canto) return [];
    return versosPara(canto, contextoVerso(antes, j, oyenteEsMujer, accion)).filter((v) => !this.usadas.has(`verso-${v.id}`));
  }

  marcarVerso(id: string): void {
    this.usadas.add(`verso-${id}`);
  }
}

/** El canto hablado de una acción (archivo y texto), o null. */
export function dichoDeAccion(antes: Partido, j: Jugador, accion: Accion, texto: string): Dicho | null {
  const c = cantoDeAccion(antes, accion);
  if (!c) return null;
  const archivo = c.startsWith('numero-') ? archivoNumero(Number(c.slice(7))) : archivoCanto(c as IdCanto);
  return { quien: j, archivo, texto };
}

/** El remate que corresponde a jugar esta carta, o null: "¡Tomá!" si gana la ronda, o el de carta brava. */
function remateDeCarta(antes: Partido, j: Jugador, accion: Accion): 'ganaRonda' | 'tiraBrava' | null {
  const r = aplicarAccion(antes, j, accion);
  if (r.ok && esCartaQueMata(antes, r.partido, j, accion)) return 'ganaRonda';
  return esTiraBrava(antes, j, accion) ? 'tiraBrava' : null;
}

/** Declara un número que le gana al que ya dijo el otro: después del número va "¡Por atrevido!". */
export function ganaDiciendo(antes: Partido, j: Jugador, accion: Accion): boolean {
  if (accion.tipo !== 'declararEnvido') return false;
  const delOtro = antes.manoActual.envido.declaraciones[otro(j)];
  return delOtro?.tipo === 'puntos' && accion.puntos > delOtro.puntos;
}

/** Una carta que gana la ronda con un bravo: momento del "¡Tomá, para que te entretengas!". */
export function esCartaQueMata(antes: Partido, despues: Partido, j: Jugador, accion: Accion): boolean {
  return ganaRonda(antes, despues, j, accion) && accion.tipo === 'jugarCarta' && jerarquia(accion.carta) >= 8;
}
