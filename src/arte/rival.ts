// Rival de cada partido: cara al azar entre los retratos (nunca la del jugador) y estilo de juego
// al azar entre las cuatro personalidades, sin anunciarlo (Decisión de Eric, Fase 3).
import { PERSONALIDADES } from '../ia/niveles';
import type { IdPersonalidad } from '../ia/tipos';
import { enteroMenorQue, type EstadoRng } from '../motor';
import { RETRATOS, type IdRetrato } from './catalogo';

export interface Rival {
  retrato: IdRetrato;
  personalidad: IdPersonalidad;
}

export function elegirRival(retratoDelJugador: IdRetrato, rng: EstadoRng): [Rival, EstadoRng] {
  const caras = RETRATOS.filter((r) => r.id !== retratoDelJugador);
  const [i, r1] = enteroMenorQue(rng, caras.length);
  const estilos = Object.keys(PERSONALIDADES) as IdPersonalidad[];
  const [k, r2] = enteroMenorQue(r1, estilos.length);
  return [{ retrato: caras[i]!.id, personalidad: estilos[k]! }, r2];
}
