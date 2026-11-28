// Textos de la mesa: nombres de los cantos y resumen de cada mano.
import { nombreCarta, type Accion, type Jugador, type Partido, type ResumenMano } from '../motor';

export const NOMBRE: Record<Jugador, string> = { 0: 'Vos', 1: 'Rival' };

const CANTOS_ENVIDO = { envido: 'Envido', realEnvido: 'Real envido', faltaEnvido: 'Falta envido' } as const;
/** Nombre del canto que sube al nivel índice + 1: [truco, retruco, vale cuatro]. */
const NIVELES_TRUCO: readonly string[] = ['Truco', 'Retruco', 'Vale cuatro'];

/** Texto del botón (y de lo que se dice en la mesa) para una acción. */
export function etiquetaAccion(p: Partido, accion: Accion): string {
  const m = p.manoActual;
  switch (accion.tipo) {
    case 'jugarCarta':
      return nombreCarta(accion.carta);
    case 'cantarEnvido':
      return CANTOS_ENVIDO[accion.canto];
    case 'cantarEnvidoYTruco':
      return `${CANTOS_ENVIDO[accion.canto]} y truco`;
    case 'cantarTruco':
      if (m.truco.pendiente) return `Quiero ${NIVELES_TRUCO[m.truco.pendiente.nivel]!.toLowerCase()}`;
      return NIVELES_TRUCO[m.truco.nivel]!;
    case 'cantarFlor':
      return 'Flor';
    case 'contraflor':
      return 'Contraflor';
    case 'contraflorAlResto':
      return 'Contraflor al resto';
    case 'quiero':
      return m.flor.estado === 'pendiente' ? 'Con flor quiero' : 'Quiero';
    case 'noQuiero':
      return m.flor.estado === 'pendiente' ? 'Con flor me achico' : 'No quiero';
    case 'declararEnvido':
      return String(accion.puntos);
    case 'sonBuenas':
      return 'Son buenas';
    case 'irseAlMazo':
      return 'Me voy al mazo';
    case 'mostrarCartas':
      return 'Mostrar cartas';
    case 'repartir':
      return 'Repartir';
  }
}

/** Frase para el historial: "Rival: ¡Truco!" o "Vos jugaste 7 de oro". */
export function fraseDeAccion(p: Partido, j: Jugador, accion: Accion): string {
  if (accion.tipo === 'jugarCarta') return `${NOMBRE[j]} ${j === 0 ? 'jugaste' : 'jugó'} ${nombreCarta(accion.carta)}`;
  if (accion.tipo === 'repartir') return `— Mano nueva —`;
  return `${NOMBRE[j]}: ${etiquetaAccion(p, accion)}`;
}

function motivoDelTruco(r: ResumenMano): string {
  const perdedor: Jugador = r.ganadorTruco === 0 ? 1 : 0;
  switch (r.motivo) {
    case 'rondas':
      return 'por las rondas';
    case 'noQuieroTruco':
      return perdedor === 0 ? 'no quisiste el truco' : 'no quiso el truco';
    case 'mazo':
      return perdedor === 0 ? 'te fuiste al mazo' : 'se fue al mazo';
    case 'envidoDefineChico':
      return 'no se jugó';
  }
}

export function lineasDelResumen(r: ResumenMano, nombreRival = 'Rival'): string[] {
  const NOMBRE: Record<Jugador, string> = { 0: 'Vos', 1: nombreRival };
  const lineas: string[] = [];
  if (r.flor) {
    const modo = r.flor.querida ? 'querida' : 'sin respuesta o achicada';
    lineas.push(`Flor (${r.flor.nivel}, ${modo}): ${NOMBRE[r.flor.ganador]} +${r.flor.puntos}`);
  }
  if (r.envido) {
    const modo = r.envido.porMazo ? 'por irse al mazo' : r.envido.querido ? 'querido' : 'no querido';
    lineas.push(`Envido ${modo}: ${NOMBRE[r.envido.ganador]} +${r.envido.puntos}`);
  }
  if (r.motivo === 'envidoDefineChico') lineas.push('El envido definió el chico: el truco no se jugó.');
  else lineas.push(`Truco: ${NOMBRE[r.ganadorTruco]} +${r.puntosTruco} (${motivoDelTruco(r)})`);
  if (r.sancion) {
    const quien = NOMBRE[r.sancion.jugador];
    const porque =
      r.sancion.motivo === 'ganadorNoJustifica'
        ? `ganó el envido diciendo ${r.sancion.declarado} y sus cartas no lo justifican`
        : `dijo ${r.sancion.declarado} de envido y sus cartas mostraron otra cosa`;
    lineas.push(`Sanción: ${quien} ${porque}. Todos sus puntos de la mano pasan al rival.`);
  }
  if (r.sancionAlMostrar) {
    lineas.push(
      `Sanción al mostrar: ${NOMBRE[r.sancionAlMostrar.jugador]} dijo ${r.sancionAlMostrar.declarado} de envido y las cartas no lo justifican. Pierde sus puntos de la mano.`,
    );
  }
  lineas.push(`Se anotan: Vos +${r.anotados[0]}, ${nombreRival} +${r.anotados[1]}`);
  if (r.chicoGanadoPor !== null) lineas.push(`¡${NOMBRE[r.chicoGanadoPor]} ${r.chicoGanadoPor === 0 ? 'ganaste' : 'ganó'} el chico!`);
  return lineas;
}
