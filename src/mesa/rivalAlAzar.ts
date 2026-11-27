// Rival de prueba de la Fase 1: elige al azar entre sus acciones legales.
// No se va al mazo salvo que sea lo único que puede hacer, para que las manos se jueguen enteras.
// Solo recibe su vista (nunca ve tus cartas). En la Fase 2 lo reemplaza la IA.
import { enteroMenorQue, type Accion, type EstadoRng, type VistaJugador } from '../motor';

export function elegirAlAzar(vista: VistaJugador, rng: EstadoRng): [Accion, EstadoRng] {
  const sinMazo = vista.acciones.filter((a) => a.tipo !== 'irseAlMazo');
  const opciones = sinMazo.length > 0 ? sinMazo : vista.acciones;
  const [i, siguiente] = enteroMenorQue(rng, opciones.length);
  return [opciones[i]!, siguiente];
}
