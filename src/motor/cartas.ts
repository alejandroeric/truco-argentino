// Baraja española de 40 cartas, jerarquía del truco y valores para envido y flor.
// Fuente: REGLAS.md, sección 1.

export type Palo = 'espada' | 'basto' | 'oro' | 'copa';
export type Numero = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 10 | 11 | 12;

export interface Carta {
  numero: Numero;
  palo: Palo;
}

export const PALOS: readonly Palo[] = ['espada', 'basto', 'oro', 'copa'];
export const NUMEROS: readonly Numero[] = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

export function crearMazo(): Carta[] {
  const mazo: Carta[] = [];
  for (const palo of PALOS) {
    for (const numero of NUMEROS) mazo.push({ numero, palo });
  }
  return mazo;
}

export function idCarta(c: Carta): string {
  return `${c.numero}-${c.palo}`;
}

export function cartaDesdeId(id: string): Carta {
  const [n, palo] = id.split('-');
  const numero = Number(n) as Numero;
  if (!NUMEROS.includes(numero) || !PALOS.includes(palo as Palo)) {
    throw new Error(`Carta inválida: ${id}`);
  }
  return { numero, palo: palo as Palo };
}

/** Atajo para tests y ejemplos: c(7, 'oro'). */
export function c(numero: Numero, palo: Palo): Carta {
  return { numero, palo };
}

export function mismaCarta(a: Carta, b: Carta): boolean {
  return a.numero === b.numero && a.palo === b.palo;
}

export function nombreCarta(carta: Carta): string {
  return `${carta.numero} de ${carta.palo}`;
}

/**
 * Jerarquía para el truco (5.1): número más alto = carta más fuerte.
 * 14 = 1 de espada ... 1 = los cuatro. Las cartas con el mismo valor empatan (parda).
 */
export function jerarquia(carta: Carta): number {
  const { numero, palo } = carta;
  if (numero === 1 && palo === 'espada') return 14;
  if (numero === 1 && palo === 'basto') return 13;
  if (numero === 7 && palo === 'espada') return 12;
  if (numero === 7 && palo === 'oro') return 11;
  switch (numero) {
    case 3: return 10;
    case 2: return 9;
    case 1: return 8; // 1 de oro y 1 de copa
    case 12: return 7;
    case 11: return 6;
    case 10: return 5;
    case 7: return 4; // 7 de copa y 7 de basto
    case 6: return 3;
    case 5: return 2;
    case 4: return 1;
  }
}

/** 1 si gana a, -1 si gana b, 0 si es parda. */
export function comparar(a: Carta, b: Carta): 1 | 0 | -1 {
  const d = jerarquia(a) - jerarquia(b);
  return d > 0 ? 1 : d < 0 ? -1 : 0;
}

/** Valor de una carta para el envido (4.1.2): las figuras valen 0. */
export function valorEnvido(carta: Carta): number {
  return carta.numero >= 10 ? 0 : carta.numero;
}

/**
 * Puntos de envido de una mano (1.4): con dos o más cartas del mismo palo, 20 + las dos mayores
 * de ese palo; si no, la carta de mayor valor. Con tres del mismo palo se cuentan las dos mayores.
 */
export function puntosDeEnvido(cartas: readonly Carta[]): number {
  let mejor = 0;
  for (const carta of cartas) mejor = Math.max(mejor, valorEnvido(carta));
  for (const palo of PALOS) {
    const valores = cartas.filter((x) => x.palo === palo).map(valorEnvido).sort((a, b) => b - a);
    if (valores.length >= 2) mejor = Math.max(mejor, 20 + valores[0]! + valores[1]!);
  }
  return mejor;
}

/**
 * Números de envido que un jugador puede justificar mostrando cartas: cada carta sola o cada
 * par del mismo palo. Sirve para verificar si mintió al declarar (4.6.6, 4.6.9).
 */
export function valoresMostrables(cartas: readonly Carta[]): Set<number> {
  const valores = new Set<number>();
  for (let i = 0; i < cartas.length; i++) {
    const a = cartas[i]!;
    valores.add(valorEnvido(a));
    for (let j = i + 1; j < cartas.length; j++) {
      const b = cartas[j]!;
      if (a.palo === b.palo) valores.add(20 + valorEnvido(a) + valorEnvido(b));
    }
  }
  return valores;
}

/** Las cartas que justifican un número declarado, o null si no se puede justificar. */
export function cartasQueJustifican(cartas: readonly Carta[], puntos: number): Carta[] | null {
  for (let i = 0; i < cartas.length; i++) {
    const a = cartas[i]!;
    for (let j = i + 1; j < cartas.length; j++) {
      const b = cartas[j]!;
      if (a.palo === b.palo && 20 + valorEnvido(a) + valorEnvido(b) === puntos) return [a, b];
    }
  }
  const sola = cartas.find((x) => valorEnvido(x) === puntos);
  return sola ? [sola] : null;
}

/** Números válidos para declarar el envido (4.6.3): del 0 al 7 y del 20 al 33. */
export const NUMEROS_DE_ENVIDO: readonly number[] = [
  0, 1, 2, 3, 4, 5, 6, 7, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33,
];

/** Flor: tres cartas del mismo palo (REGLAS 5.1). */
export function tieneFlor(cartas: readonly Carta[]): boolean {
  return cartas.length === 3 && cartas.every((x) => x.palo === cartas[0]!.palo);
}

/** Valor de la flor: 20 + la suma de las tres cartas (figuras valen 0). */
export function puntosDeFlor(cartas: readonly Carta[]): number {
  return 20 + cartas.reduce((suma, x) => suma + valorEnvido(x), 0);
}
