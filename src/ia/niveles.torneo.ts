// Torneos entre niveles (Fase 2): cada nivel tiene que ganarle al de abajo. Se juega con
// partidas duplicadas (ver `porcentaje`) para descontar la suerte de las cartas. Cantidad de
// partidos: variable de entorno PARTIDOS (por defecto 400, siempre en pares).
//
// Decisión de Eric: la suerte de las cartas limita la diferencia entre dos niveles que juegan
// bien, así que no se exige el 60% original. Medido en 400 partidos: Canchero 59,3% contra
// Dominguero y Taita 55,8% contra Canchero. Los mínimos dejan margen para la suerte de cada
// corrida y fallan si un cambio empeora un nivel de verdad.
import { describe, expect, it } from 'vitest';
import { rngDesdeNumero, type Config } from '../motor';
import { JugadorIA } from './decision';
import { PERSONALIDADES } from './niveles';
import { RivalAlAzar, jugarPartido, type Competidor } from './torneo';
import type { Dificultad, IdPersonalidad } from './tipos';

const entorno = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const PARTIDOS = Number(entorno.PARTIDOS ?? 400);
const IDS = Object.keys(PERSONALIDADES) as IdPersonalidad[];

function crear(nivel: Dificultad | 'azar', i: number, semilla: number): Competidor {
  if (nivel === 'azar') return new RivalAlAzar(rngDesdeNumero(semilla));
  return new JugadorIA({ dificultad: nivel, personalidad: IDS[i % IDS.length]! }, rngDesdeNumero(semilla));
}

/**
 * Partidas duplicadas: cada reparto se juega dos veces con la misma semilla de cartas, cambiando
 * de silla. Las manos que le tocaron a un nivel en el primer partido le tocan al otro en el
 * segundo, así la suerte de las cartas se compensa y queda la diferencia de juego.
 * (La mezcla solo avanza al repartir, así que la misma semilla da las mismas manos a cada silla
 * aunque los jugadores decidan distinto.)
 */
function porcentaje(arriba: Dificultad, abajo: Dificultad | 'azar'): number {
  let ganados = 0;
  for (let i = 0; i < PARTIDOS; i++) {
    const par = Math.floor(i / 2);
    const config: Config = { puntosPorChico: par % 2 === 0 ? 30 : 15, conFlor: par % 4 >= 2 };
    const a = crear(arriba, par, 1000 + par);
    const b = crear(abajo, par + 1, 5000 + par);
    const arribaEnCero = i % 2 === 0;
    const cartas = rngDesdeNumero(9000 + par); // mismas cartas en los dos partidos del par
    const r = arribaEnCero ? jugarPartido(a, b, config, cartas) : jugarPartido(b, a, config, cartas);
    if ((r.ganador === 0) === arribaEnCero) ganados++;
  }
  const pct = (100 * ganados) / PARTIDOS;
  console.log(`${arriba} vs ${abajo}: ${ganados}/${PARTIDOS} = ${pct.toFixed(1)}%`);
  return pct;
}

describe('torneos entre niveles', () => {
  it('Dominguero le gana al rival al azar al menos el 75%', () => {
    expect(porcentaje('dominguero', 'azar')).toBeGreaterThanOrEqual(75);
  });
  it('Canchero le gana a Dominguero al menos el 55%', () => {
    expect(porcentaje('canchero', 'dominguero')).toBeGreaterThanOrEqual(55);
  });
  it('Taita le gana a Canchero al menos el 52%', () => {
    expect(porcentaje('taita', 'canchero')).toBeGreaterThanOrEqual(52);
  });
});
