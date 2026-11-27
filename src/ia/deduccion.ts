// Deducción de las cartas del rival a partir de lo que se vio y se escuchó en la mesa.
// No tira manos al azar: revisa cuáles de las cartas que quedan cierran con cada hecho
// (cartas jugadas, cuenta del envido, cantos) y le da a cada posibilidad una certeza.
import {
  crearMazo,
  idCarta,
  jerarquia,
  otro,
  puntosDeEnvido,
  puntosDeFlor,
  tieneFlor,
  type CantoEnvido,
  type Carta,
  type VistaJugador,
} from '../motor';
import { potencia } from './fuerza';
import { interpretarHistorial } from './historial';
import { tasaMentiraEnvido, tasaMentiraTruco } from './perfil';
import type { Habilidades, MemoriaIA, Personalidad } from './tipos';

export interface ManoPosible {
  /** Las cartas que el rival todavía tiene en la mano. */
  cartas: Carta[];
  /** Su jerarquía para el truco, para calcular rápido. */
  fuerzas: number[];
  /** La mano completa del rival (jugadas + en la mano). */
  completa: Carta[];
  envido: number;
  /** Potencia para el truco de la mano completa (dos mejores cartas). */
  potencia: number;
  peso: number;
}

export interface Creencia {
  manos: ManoPosible[];
  total: number;
}

export type Certeza = 'segura' | 'muy probable' | 'posible' | 'descartada';

export function certeza(p: number): Certeza {
  if (p >= 0.95) return 'segura';
  if (p >= 0.5) return 'muy probable';
  if (p >= 0.1) return 'posible';
  return 'descartada';
}

/** Probabilidad de que el rival tenga (o haya tenido) esta carta en su mano completa. */
export function probCarta(cre: Creencia, carta: Carta): number {
  if (cre.total === 0) return 0;
  const id = idCarta(carta);
  let suma = 0;
  for (const m of cre.manos) if (m.completa.some((x) => idCarta(x) === id)) suma += m.peso;
  return suma / cre.total;
}

/** Probabilidad de que el envido del rival cumpla una condición. */
export function probEnvido(cre: Creencia, condicion: (envido: number) => boolean): number {
  if (cre.total === 0) return 0.5;
  let suma = 0;
  for (const m of cre.manos) if (condicion(m.envido)) suma += m.peso;
  return suma / cre.total;
}

export function probFlor(cre: Creencia, condicion: (flor: number) => boolean): number {
  let suma = 0;
  let total = 0;
  for (const m of cre.manos) {
    if (!tieneFlor(m.completa)) continue;
    total += m.peso;
    if (condicion(puntosDeFlor(m.completa))) suma += m.peso;
  }
  return total > 0 ? suma / total : 0.5;
}

function combinaciones<T>(elementos: readonly T[], k: number): T[][] {
  const resultado: T[][] = [];
  const actual: T[] = [];
  const recorrer = (desde: number): void => {
    if (actual.length === k) {
      resultado.push([...actual]);
      return;
    }
    for (let i = desde; i <= elementos.length - (k - actual.length); i++) {
      actual.push(elementos[i]!);
      recorrer(i + 1);
      actual.pop();
    }
  };
  recorrer(0);
  return resultado;
}

/** Envido típico de quien hace cada canto (si no miente). */
const CENTRO_CANTO: Record<CantoEnvido, number> = { envido: 25, realEnvido: 27, faltaEnvido: 29 };

/** Curva suave entre 0 y 1: qué tan creíble es un canto según el valor real. */
const suave = (x: number, centro: number, ancho: number): number => 1 / (1 + Math.exp(-(x - centro) / ancho));

/**
 * Reparte el peso entre las manos que cierran con una declaración y las que no:
 * las que cierran se quedan con (1 - mentira) del peso total, las demás con `mentira`.
 */
function aplicarDeclaracion(manos: ManoPosible[], cierra: (m: ManoPosible) => boolean, mentira: number): void {
  let pesoCierra = 0;
  let pesoNoCierra = 0;
  for (const m of manos) {
    if (cierra(m)) pesoCierra += m.peso;
    else pesoNoCierra += m.peso;
  }
  if (pesoCierra === 0 || pesoNoCierra === 0) return;
  for (const m of manos) {
    m.peso = cierra(m) ? (m.peso * (1 - mentira)) / pesoCierra : (m.peso * mentira) / pesoNoCierra;
  }
}

export function deducir(v: VistaJugador, mem: MemoriaIA, hab: Habilidades, pers: Personalidad): Creencia {
  const yo = v.yo;
  const el = otro(yo);
  const jugadasDelRival = v.rondas.map((r) => r.cartas[el]).filter((c): c is Carta => c !== null);

  // 1. Hechos seguros: las cartas que se ven no las puede tener en la mano.
  const conocidas = new Set<string>();
  for (const c of v.misCartasIniciales) conocidas.add(idCarta(c));
  for (const r of v.rondas) for (const c of r.cartas) if (c) conocidas.add(idCarta(c));
  for (const c of v.mostradas[el]) conocidas.add(idCarta(c));

  const k = v.cartasEnManoDelRival;
  let candidatas: Carta[][];
  if (v.mostradas[el].length === 3) {
    const jugadas = new Set(jugadasDelRival.map(idCarta));
    candidatas = [v.mostradas[el].filter((c) => !jugadas.has(idCarta(c)))];
  } else {
    const restantes = crearMazo().filter((c) => !conocidas.has(idCarta(c)));
    candidatas = combinaciones(restantes, k);
  }

  const hechos = interpretarHistorial(v.historial);
  const florDelRival = hechos.some((h) => (h.tipo === 'cantaFlor' || h.tipo === 'respondeFlor') && h.jugador === el);
  // Si la IA cantó flor y se resolvió sin respuesta, el rival no tiene flor (lo dice el motor).
  const rivalSinFlor =
    v.config.conFlor && v.flor.cantor === yo && !florDelRival && v.flor.estado === 'resuelta';

  const manos: ManoPosible[] = [];
  for (const cartas of candidatas) {
    const completa = [...jugadasDelRival, ...cartas];
    if (florDelRival && !tieneFlor(completa)) continue;
    if (rivalSinFlor && tieneFlor(completa)) continue;
    manos.push({
      cartas,
      fuerzas: cartas.map(jerarquia),
      completa,
      envido: puntosDeEnvido(completa),
      potencia: potencia(completa),
      peso: 1,
    });
  }

  if (hab.cuentaEnvido) {
    const mentiraEnvido = tasaMentiraEnvido(v, mem, hab, pers);
    const mentiraTruco = tasaMentiraTruco(v, mem, hab, pers);

    // 2. Cantos: quien canta o quiere suele tener; quien no quiere suele no tener.
    for (const h of hechos) {
      if (h.jugador !== el) continue;
      for (const m of manos) {
        let f = 1;
        // Quien canta falta suele tener 29 o más; quien sube, todavía un poco más.
        if (h.tipo === 'cantaEnvido') f = suave(m.envido, CENTRO_CANTO[h.canto] + (h.esSubida ? 1 : 0), 1.8);
        else if (h.tipo === 'quiereEnvido') f = suave(m.envido, 24, 2.5);
        else if (h.tipo === 'noQuiereEnvido') f = 1 - suave(m.envido, 25, 2.5);
        else if (h.tipo === 'cantaTruco') f = suave(m.potencia, 18 + h.nivel, 2);
        else if (h.tipo === 'quiereTruco') f = suave(m.potencia, 17, 2.5);
        else continue;
        const mentira = h.tipo.includes('Truco') ? mentiraTruco : mentiraEnvido;
        m.peso *= (1 - mentira) * f + mentira;
      }
    }

    // 3. Pistas de comportamiento (solo el Taita).
    if (hab.pistas) {
      const primera = v.rondas[0];
      const abrio = primera?.empieza === el ? primera.cartas[el] : null;
      if (abrio && jerarquia(abrio) <= 3) {
        // Abrió con un 4, 5 o 6: suele guardarse algo fuerte (o no tiene nada y ensucia).
        for (const m of manos) if (m.fuerzas.some((f) => f >= 10)) m.peso *= 1.5;
      }
      for (const r of v.rondas) {
        const mia = r.cartas[yo];
        const suya = r.cartas[el];
        if (!mia || !suya || r.empieza !== yo) continue;
        const diferencia = jerarquia(suya) - jerarquia(mia);
        if (diferencia > 0 && diferencia <= 2) {
          // Mató con lo justo: probablemente no tiene algo mejor (salvo que esconda cartas).
          const esconde = mem.perfil.pescas > 0 ? 0.9 : 0.75;
          for (const m of manos) if (m.fuerzas.some((f) => f > jerarquia(suya))) m.peso *= esconde;
        }
      }
    }

    // 4. Cuenta del envido: el número que declaró y si dijo "son buenas".
    const dRival = v.envido.declaraciones[el];
    if (dRival?.tipo === 'puntos') aplicarDeclaracion(manos, (m) => m.envido === dRival.puntos, mentiraEnvido);
    const dMia = v.envido.declaraciones[yo];
    if (dRival?.tipo === 'sonBuenas' && dMia?.tipo === 'puntos') {
      // Dijo "son buenas" (es pie, y empatando pierde): no tiene más que lo que declaré.
      aplicarDeclaracion(manos, (m) => m.envido <= dMia.puntos, 0.05);
    }
  }

  const total = manos.reduce((s, m) => s + m.peso, 0);
  return { manos, total };
}
