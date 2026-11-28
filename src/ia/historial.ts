// Traduce el historial público de la mano a hechos: quién cantó qué y qué respondió a qué.
import type { Accion, CantoEnvido, EventoPublico, Jugador } from '../motor';

export type Hecho =
  | { tipo: 'cantaEnvido'; jugador: Jugador; canto: CantoEnvido; esSubida: boolean }
  | { tipo: 'quiereEnvido'; jugador: Jugador }
  | { tipo: 'noQuiereEnvido'; jugador: Jugador }
  | { tipo: 'cantaTruco'; jugador: Jugador; nivel: number }
  | { tipo: 'quiereTruco'; jugador: Jugador }
  | { tipo: 'noQuiereTruco'; jugador: Jugador }
  | { tipo: 'cantaFlor'; jugador: Jugador }
  | { tipo: 'respondeFlor'; jugador: Jugador }
  | { tipo: 'juegaCarta'; jugador: Jugador; indice: number }
  | { tipo: 'mazo'; jugador: Jugador };

const ES_DE_FLOR: ReadonlySet<Accion['tipo']> = new Set(['cantarFlor', 'contraflor', 'contraflorAlResto']);

export function interpretarHistorial(historial: readonly EventoPublico[]): Hecho[] {
  const hechos: Hecho[] = [];
  let envidoPendiente = false;
  let trucoPendiente = false;
  let nivelTruco = 0;
  let cartas = 0;
  let anterior: Accion['tipo'] | null = null;
  let autorAnterior: Jugador | null = null;

  for (const { jugador, accion } of historial) {
    switch (accion.tipo) {
      case 'cantarEnvido':
        hechos.push({ tipo: 'cantaEnvido', jugador, canto: accion.canto, esSubida: envidoPendiente });
        envidoPendiente = true;
        break;
      case 'cantarEnvidoYTruco':
        // Las dos cosas de una vez: primero se responde el envido, después el truco (4.8).
        hechos.push({ tipo: 'cantaEnvido', jugador, canto: accion.canto, esSubida: false });
        envidoPendiente = true;
        nivelTruco += 1;
        trucoPendiente = true;
        hechos.push({ tipo: 'cantaTruco', jugador, nivel: nivelTruco });
        break;
      case 'cantarTruco':
        if (envidoPendiente) {
          hechos.push({ tipo: 'noQuiereEnvido', jugador }); // 4.2.3
          envidoPendiente = false;
        }
        nivelTruco += 1;
        trucoPendiente = true;
        hechos.push({ tipo: 'cantaTruco', jugador, nivel: nivelTruco });
        break;
      case 'cantarFlor':
        envidoPendiente = false; // la flor anula el envido
        hechos.push({ tipo: 'cantaFlor', jugador });
        break;
      case 'contraflor':
      case 'contraflorAlResto':
        hechos.push({ tipo: 'respondeFlor', jugador });
        break;
      case 'quiero':
      case 'noQuiero': {
        const quiere = accion.tipo === 'quiero';
        // Con la flor pendiente no se puede hacer otra cosa: la responde el otro, justo después.
        // (Si la flor se resolvió sola, el siguiente "quiero" del mismo jugador es para el truco.)
        if (anterior !== null && ES_DE_FLOR.has(anterior) && jugador !== autorAnterior) {
          hechos.push({ tipo: 'respondeFlor', jugador });
        } else if (envidoPendiente) {
          hechos.push({ tipo: quiere ? 'quiereEnvido' : 'noQuiereEnvido', jugador });
          envidoPendiente = false;
        } else if (trucoPendiente) {
          hechos.push({ tipo: quiere ? 'quiereTruco' : 'noQuiereTruco', jugador });
          trucoPendiente = false;
        }
        break;
      }
      case 'jugarCarta':
        hechos.push({ tipo: 'juegaCarta', jugador, indice: cartas++ });
        break;
      case 'irseAlMazo':
        hechos.push({ tipo: 'mazo', jugador });
        break;
      default:
        break;
    }
    anterior = accion.tipo;
    autorAnterior = jugador;
  }
  return hechos;
}

export function cantoEnvido(hechos: readonly Hecho[], j: Jugador): boolean {
  return hechos.some((h) => h.tipo === 'cantaEnvido' && h.jugador === j);
}

export function cantoTruco(hechos: readonly Hecho[], j: Jugador): boolean {
  return hechos.some((h) => h.tipo === 'cantaTruco' && h.jugador === j);
}
