// Casos de prueba de REGLAS.md, sección 10 (casos 10 a 56).
// Convención: repartidor = 1, así el jugador 0 es mano y juega primero.
import { describe, expect, it } from 'vitest';
import { c, type Carta } from './cartas';
import { rngDesdeNumero } from './mezcla';
import {
  accionesLegales,
  aplicarAccion,
  crearPartido,
  crearPartidoConCartas,
  fase,
  mismaAccion,
  quienActua,
} from './partido';
import { estaEnMalas } from './reglas';
import { otro, type Accion, type Config, type Jugador, type Partido } from './tipos';

function hacer(p: Partido, j: Jugador, a: Accion): Partido {
  const r = aplicarAccion(p, j, a);
  if (!r.ok) throw new Error(r.error);
  return r.partido;
}
const jugar = (p: Partido, j: Jugador, carta: Carta): Partido => hacer(p, j, { tipo: 'jugarCarta', carta });
const puede = (p: Partido, j: Jugador, a: Accion): boolean =>
  accionesLegales(p, j).some((x) => mismaAccion(x, a));

function partida(
  cartas0: Carta[],
  cartas1: Carta[],
  extra: { puntos?: [number, number]; chicos?: [number, number]; config?: Partial<Config> } = {},
): Partido {
  return crearPartidoConCartas({ cartas: [cartas0, cartas1], repartidor: 1, ...extra });
}

const E: Accion = { tipo: 'cantarEnvido', canto: 'envido' };
const R: Accion = { tipo: 'cantarEnvido', canto: 'realEnvido' };
const F: Accion = { tipo: 'cantarEnvido', canto: 'faltaEnvido' };
const QUIERO: Accion = { tipo: 'quiero' };
const NO_QUIERO: Accion = { tipo: 'noQuiero' };
const TRUCO: Accion = { tipo: 'cantarTruco' };
const MAZO: Accion = { tipo: 'irseAlMazo' };
const declarar = (puntos: number): Accion => ({ tipo: 'declararEnvido', puntos });
const SON_BUENAS: Accion = { tipo: 'sonBuenas' };

describe('rondas y pardas (REGLAS 3)', () => {
  it('caso 10 y 43: gana primera y segunda, no se juega tercera y la mano vale 1', () => {
    let p = partida([c(1, 'espada'), c(1, 'basto'), c(4, 'copa')], [c(5, 'oro'), c(6, 'oro'), c(4, 'oro')]);
    p = jugar(p, 0, c(1, 'espada'));
    p = jugar(p, 1, c(5, 'oro'));
    p = jugar(p, 0, c(1, 'basto'));
    p = jugar(p, 1, c(6, 'oro'));
    const r = p.manoActual.resumen!;
    expect(r.ganadorTruco).toBe(0);
    expect(r.puntosTruco).toBe(1);
    expect(p.manoActual.rondas).toHaveLength(2);
    expect(p.puntos).toEqual([1, 0]);
  });

  it('caso 11: primera parda, la segunda la empieza el mano y la gana el pie', () => {
    let p = partida([c(3, 'espada'), c(4, 'copa'), c(5, 'copa')], [c(3, 'oro'), c(7, 'espada'), c(4, 'oro')]);
    p = jugar(p, 0, c(3, 'espada'));
    p = jugar(p, 1, c(3, 'oro'));
    expect(p.manoActual.turno).toBe(0);
    p = jugar(p, 0, c(4, 'copa'));
    p = jugar(p, 1, c(7, 'espada'));
    expect(p.manoActual.resumen!.ganadorTruco).toBe(1);
  });

  it('caso 12: primera y segunda pardas, define la tercera', () => {
    let p = partida([c(3, 'espada'), c(2, 'espada'), c(4, 'copa')], [c(3, 'oro'), c(2, 'oro'), c(5, 'oro')]);
    p = jugar(p, 0, c(3, 'espada'));
    p = jugar(p, 1, c(3, 'oro'));
    p = jugar(p, 0, c(2, 'espada'));
    p = jugar(p, 1, c(2, 'oro'));
    p = jugar(p, 0, c(4, 'copa'));
    p = jugar(p, 1, c(5, 'oro'));
    expect(p.manoActual.resumen!.ganadorTruco).toBe(1);
  });

  it('caso 13: las tres pardas, gana el mano', () => {
    let p = partida([c(3, 'espada'), c(2, 'espada'), c(4, 'copa')], [c(3, 'oro'), c(2, 'oro'), c(4, 'oro')]);
    p = jugar(p, 0, c(3, 'espada'));
    p = jugar(p, 1, c(3, 'oro'));
    p = jugar(p, 0, c(2, 'espada'));
    p = jugar(p, 1, c(2, 'oro'));
    p = jugar(p, 0, c(4, 'copa'));
    p = jugar(p, 1, c(4, 'oro'));
    expect(p.manoActual.resumen!.ganadorTruco).toBe(0);
  });

  it('casos 14 y 16: el pie gana primera, empieza la segunda, y la parda le da la mano', () => {
    let p = partida([c(4, 'copa'), c(3, 'espada'), c(5, 'copa')], [c(5, 'oro'), c(3, 'oro'), c(6, 'oro')]);
    p = jugar(p, 0, c(4, 'copa'));
    p = jugar(p, 1, c(5, 'oro'));
    expect(p.manoActual.turno).toBe(1); // caso 16
    p = jugar(p, 1, c(3, 'oro'));
    p = jugar(p, 0, c(3, 'espada'));
    expect(p.manoActual.resumen!.ganadorTruco).toBe(1);
    expect(p.manoActual.rondas).toHaveLength(2);
  });

  it('caso 15: uno a uno y tercera parda, gana quien ganó primera', () => {
    let p = partida([c(1, 'espada'), c(4, 'copa'), c(3, 'espada')], [c(5, 'oro'), c(1, 'basto'), c(3, 'oro')]);
    p = jugar(p, 0, c(1, 'espada'));
    p = jugar(p, 1, c(5, 'oro'));
    p = jugar(p, 0, c(4, 'copa'));
    p = jugar(p, 1, c(1, 'basto'));
    p = jugar(p, 1, c(3, 'oro'));
    p = jugar(p, 0, c(3, 'espada'));
    expect(p.manoActual.resumen!.ganadorTruco).toBe(0);
  });

  it('caso 15 (bis): si primera la ganó el pie, la tercera parda la gana el pie (no el mano)', () => {
    // 0 es mano. Primera: el pie (1) gana. Segunda: gana el mano. Tercera: parda.
    let p = partida([c(4, 'copa'), c(1, 'espada'), c(3, 'espada')], [c(7, 'oro'), c(5, 'basto'), c(3, 'oro')]);
    p = jugar(p, 0, c(4, 'copa'));
    p = jugar(p, 1, c(7, 'oro'));
    p = jugar(p, 1, c(5, 'basto'));
    p = jugar(p, 0, c(1, 'espada'));
    p = jugar(p, 0, c(3, 'espada'));
    p = jugar(p, 1, c(3, 'oro'));
    expect(p.manoActual.rondas.map((r) => r.resultado)).toEqual([1, 0, 'parda']);
    expect(p.manoActual.resumen!.ganadorTruco).toBe(1);
  });

  it('no se puede jugar fuera de turno ni una carta que no se tiene', () => {
    const p = partida([c(1, 'espada'), c(4, 'copa'), c(3, 'espada')], [c(5, 'oro'), c(1, 'basto'), c(3, 'oro')]);
    expect(aplicarAccion(p, 1, { tipo: 'jugarCarta', carta: c(5, 'oro') }).ok).toBe(false);
    expect(aplicarAccion(p, 0, { tipo: 'jugarCarta', carta: c(5, 'oro') }).ok).toBe(false);
  });
});

describe('envido (REGLAS 4)', () => {
  const cartas33: Carta[] = [c(7, 'copa'), c(6, 'copa'), c(4, 'espada')];
  const cartas29: Carta[] = [c(5, 'oro'), c(4, 'oro'), c(1, 'espada')];

  it('caso 17: envido no querido, 1 punto a quien lo cantó', () => {
    let p = partida(cartas33, cartas29);
    p = hacer(p, 0, E);
    p = hacer(p, 1, NO_QUIERO);
    expect(p.manoActual.envido.ganador).toBe(0);
    expect(p.manoActual.envido.puntos).toBe(1);
    expect(fase(p)).toBe('jugando');
  });

  it('caso 18: envido + envido + real envido querido vale 7', () => {
    let p = partida(cartas33, cartas29);
    p = hacer(p, 0, E);
    p = hacer(p, 1, E);
    p = hacer(p, 0, R);
    p = hacer(p, 1, QUIERO);
    expect(fase(p)).toBe('declarandoEnvido');
    expect(quienActua(p)).toBe(0); // declara primero el mano
    p = hacer(p, 0, declarar(33));
    p = hacer(p, 1, SON_BUENAS);
    expect(p.manoActual.envido.ganador).toBe(0);
    expect(p.manoActual.envido.puntos).toBe(7);
  });

  it('caso 19: envido + envido + real + falta no querido vale 7', () => {
    let p = partida(cartas33, cartas29);
    p = hacer(p, 0, E);
    p = hacer(p, 1, E);
    p = hacer(p, 0, R);
    p = hacer(p, 1, F);
    p = hacer(p, 0, NO_QUIERO);
    expect(p.manoActual.envido.ganador).toBe(1);
    expect(p.manoActual.envido.puntos).toBe(7);
  });

  it('caso 20: el envido no se puede cantar una tercera vez', () => {
    let p = partida(cartas33, cartas29);
    p = hacer(p, 0, E);
    p = hacer(p, 1, E);
    expect(puede(p, 0, E)).toBe(false);
    expect(puede(p, 0, R)).toBe(true);
  });

  it('caso 21: no se puede bajar (real envido y después envido)', () => {
    let p = partida(cartas33, cartas29);
    p = hacer(p, 0, R);
    expect(puede(p, 1, E)).toBe(false);
    expect(puede(p, 1, F)).toBe(true);
  });

  it('caso 22: después de que el pie juega su primera carta no se puede iniciar el envido', () => {
    let p = partida(cartas33, cartas29);
    p = jugar(p, 0, c(4, 'espada'));
    expect(puede(p, 1, E)).toBe(true); // el pie todavía puede antes de jugar
    p = jugar(p, 1, c(1, 'espada'));
    expect(puede(p, 1, E)).toBe(false);
    expect(puede(p, 0, E)).toBe(false);
  });

  it('caso 23: el mano ya jugó, no puede iniciar el envido pero sí subir uno que le cantan', () => {
    let p = partida(cartas33, cartas29);
    p = jugar(p, 0, c(4, 'espada'));
    // El pie canta truco: el mano responde y no puede iniciar envido.
    const conTruco = hacer(p, 1, TRUCO);
    expect(puede(conTruco, 0, E)).toBe(false);
    // El pie canta envido: el mano puede subirlo.
    p = hacer(p, 1, E);
    expect(puede(p, 0, R)).toBe(true);
  });

  it('caso 24: con el truco querido ya no hay envido', () => {
    let p = partida(cartas33, cartas29);
    p = hacer(p, 0, TRUCO);
    p = hacer(p, 1, QUIERO);
    expect(puede(p, 0, E)).toBe(false);
    p = jugar(p, 0, c(4, 'espada'));
    expect(puede(p, 1, E)).toBe(false);
  });

  it('caso 25: el mano canta truco antes de jugar y el pie canta envido primero', () => {
    let p = partida(cartas33, cartas29);
    p = hacer(p, 0, TRUCO);
    expect(puede(p, 1, E)).toBe(true);
    p = hacer(p, 1, E);
    expect(fase(p)).toBe('respondiendoEnvido');
    expect(quienActua(p)).toBe(0);
    p = hacer(p, 0, QUIERO);
    p = hacer(p, 0, declarar(33));
    p = hacer(p, 1, SON_BUENAS);
    // Resuelto el envido, el pie responde el truco.
    expect(fase(p)).toBe('respondiendoTruco');
    expect(quienActua(p)).toBe(1);
  });

  it('caso 26: cantar truco en respuesta al envido es no quererlo', () => {
    let p = partida(cartas33, cartas29);
    p = hacer(p, 0, E);
    p = hacer(p, 1, TRUCO);
    expect(p.manoActual.envido.estado).toBe('resuelto');
    expect(p.manoActual.envido.ganador).toBe(0);
    expect(p.manoActual.envido.puntos).toBe(1);
    expect(fase(p)).toBe('respondiendoTruco');
    expect(quienActua(p)).toBe(0);
  });

  it('caso 27: empate en el envido, gana el mano (el pie no puede declarar el mismo número)', () => {
    let p = partida([c(7, 'copa'), c(1, 'copa'), c(5, 'espada')], [c(7, 'oro'), c(1, 'oro'), c(4, 'espada')]);
    p = hacer(p, 0, E);
    p = hacer(p, 1, QUIERO);
    p = hacer(p, 0, declarar(28));
    expect(puede(p, 1, declarar(28))).toBe(false);
    expect(puede(p, 1, declarar(29))).toBe(true);
    p = hacer(p, 1, SON_BUENAS);
    expect(p.manoActual.envido.ganador).toBe(0);
  });

  it('caso 28: el pie dice "son buenas", gana el mano y muestra su 27', () => {
    let p = partida([c(7, 'copa'), c(10, 'copa'), c(5, 'espada')], cartas29);
    p = hacer(p, 0, E);
    p = hacer(p, 1, QUIERO);
    p = hacer(p, 0, declarar(27));
    p = hacer(p, 1, SON_BUENAS);
    p = hacer(p, 0, MAZO);
    expect(p.manoActual.envido.ganador).toBe(0);
    expect(p.manoActual.mostradas[0]).toEqual([c(7, 'copa'), c(10, 'copa')]);
    expect(p.manoActual.mostradas[1]).toEqual([]);
  });

  it('caso 29: el ganador declaró 30 con 27, pierde envido y truco a favor del rival', () => {
    let p = partida([c(7, 'copa'), c(10, 'copa'), c(4, 'espada')], cartas29);
    p = hacer(p, 0, E);
    p = hacer(p, 1, QUIERO);
    p = hacer(p, 0, declarar(30));
    p = hacer(p, 1, SON_BUENAS);
    p = jugar(p, 0, c(4, 'espada'));
    p = hacer(p, 1, MAZO); // el truco (1 punto) iría para 0
    // Sin la sanción: 0 sumaría 2 de envido + 1 de truco. Con la sanción todo va al rival.
    const r = p.manoActual.resumen!;
    expect(r.sancion).toEqual({ jugador: 0, motivo: 'ganadorNoJustifica', declarado: 30 });
    expect(r.anotados).toEqual([0, 3]);
  });

  it('caso 30: el perdedor declaró 31 con 25 y se vieron sus tres cartas, pierde todo', () => {
    let p = partida([c(5, 'oro'), c(10, 'oro'), c(1, 'espada')], [c(7, 'copa'), c(6, 'copa'), c(4, 'oro')]);
    p = hacer(p, 0, E);
    p = hacer(p, 1, QUIERO);
    p = hacer(p, 0, declarar(31));
    p = hacer(p, 1, declarar(33));
    p = jugar(p, 0, c(1, 'espada'));
    p = jugar(p, 1, c(6, 'copa'));
    p = jugar(p, 0, c(5, 'oro'));
    p = jugar(p, 1, c(7, 'copa'));
    p = jugar(p, 1, c(4, 'oro'));
    p = jugar(p, 0, c(10, 'oro'));
    const r = p.manoActual.resumen!;
    expect(r.ganadorTruco).toBe(0);
    expect(r.sancion?.jugador).toBe(0);
    expect(r.sancion?.motivo).toBe('perdedorMintio');
    expect(r.anotados).toEqual([0, 3]); // 2 de envido + el punto de truco que ganó 0
  });

  it('caso 31: el perdedor mintió pero se fue al mazo sin mostrar, no hay sanción', () => {
    let p = partida([c(5, 'oro'), c(10, 'oro'), c(1, 'espada')], [c(7, 'copa'), c(6, 'copa'), c(4, 'oro')]);
    p = hacer(p, 0, E);
    p = hacer(p, 1, QUIERO);
    p = hacer(p, 0, declarar(31));
    p = hacer(p, 1, declarar(33));
    p = hacer(p, 0, MAZO);
    const r = p.manoActual.resumen!;
    expect(r.sancion).toBeNull();
    expect(r.anotados).toEqual([0, 3]);
  });
});

describe('falta envido (REGLAS 4.4)', () => {
  const fuerte: Carta[] = [c(7, 'copa'), c(6, 'copa'), c(4, 'espada')];
  const debil: Carta[] = [c(5, 'oro'), c(10, 'basto'), c(1, 'espada')];

  function faltaQuerida(puntos: [number, number], config: Partial<Config> = {}): Partido {
    let p = partida(fuerte, debil, { puntos, config });
    p = hacer(p, 0, F);
    p = hacer(p, 1, QUIERO);
    p = hacer(p, 0, declarar(33));
    return hacer(p, 1, SON_BUENAS);
  }

  it('caso 32: a 30, los dos en malas, la falta querida gana el chico', () => {
    let p = faltaQuerida([10, 12]);
    expect(p.manoActual.envido.puntos).toBe(20);
    // El chico ya se definió por el envido: la mano termina sin jugar el truco.
    expect(p.manoActual.resumen!.chicoGanadoPor).toBe(0);
    expect(p.chicos).toEqual([1, 0]);
  });

  it('caso 33: a 30, 18 a 10, la falta vale 12', () => {
    expect(faltaQuerida([18, 10]).manoActual.envido.puntos).toBe(12);
  });

  it('caso 34: a 30, 22 a 25, la falta vale 5', () => {
    expect(faltaQuerida([22, 25]).manoActual.envido.puntos).toBe(5);
  });

  it('caso 35: a 15, 9 a 4, la falta vale 6', () => {
    expect(faltaQuerida([9, 4], { puntosPorChico: 15 }).manoActual.envido.puntos).toBe(6);
  });

  it('caso 36: falta envido no querida vale 1', () => {
    let p = partida(fuerte, debil, { puntos: [18, 10] });
    p = hacer(p, 0, F);
    p = hacer(p, 1, NO_QUIERO);
    expect(p.manoActual.envido.puntos).toBe(1);
  });
});

describe('flor (REGLAS 5)', () => {
  const conFlor = { config: { conFlor: true } };
  const flor38: Carta[] = [c(7, 'copa'), c(6, 'copa'), c(5, 'copa')];
  const flor26: Carta[] = [c(1, 'oro'), c(2, 'oro'), c(3, 'oro')];
  const sinFlor: Carta[] = [c(1, 'espada'), c(2, 'basto'), c(3, 'oro')];

  it('caso 37: el rival no tiene flor, suma 3 quien la cantó', () => {
    let p = partida(flor38, sinFlor, conFlor);
    p = hacer(p, 0, { tipo: 'cantarFlor' });
    expect(p.manoActual.flor.estado).toBe('resuelta');
    expect(p.manoActual.flor.ganador).toBe(0);
    expect(p.manoActual.flor.puntos).toBe(3);
  });

  it('caso 38: cantar flor anula el envido ya cantado', () => {
    let p = partida(sinFlor, flor38, conFlor);
    p = hacer(p, 0, E);
    p = hacer(p, 1, { tipo: 'cantarFlor' });
    expect(p.manoActual.envido.estado).toBe('anulado');
    expect(p.manoActual.flor.ganador).toBe(1);
    expect(fase(p)).toBe('jugando');
  });

  it('caso 39: con flor se puede callar y cantar envido con las dos mejores', () => {
    let p = partida(flor38, sinFlor, conFlor);
    expect(puede(p, 0, E)).toBe(true);
    p = hacer(p, 0, E);
    p = hacer(p, 1, QUIERO);
    p = hacer(p, 0, declarar(33));
    p = hacer(p, 1, SON_BUENAS);
    expect(p.manoActual.envido.ganador).toBe(0);
    expect(p.manoActual.envido.puntos).toBe(2);
  });

  it('caso 40: contraflor querida, 6 a la mejor flor', () => {
    let p = partida(flor38, flor26, conFlor);
    p = hacer(p, 0, { tipo: 'cantarFlor' });
    expect(fase(p)).toBe('respondiendoFlor');
    p = hacer(p, 1, { tipo: 'contraflor' });
    p = hacer(p, 0, QUIERO);
    expect(p.manoActual.flor.ganador).toBe(0);
    expect(p.manoActual.flor.puntos).toBe(6);
  });

  it('caso 41: empate de flores, gana el mano', () => {
    let p = partida([c(1, 'copa'), c(2, 'copa'), c(3, 'copa')], flor26, conFlor);
    p = hacer(p, 0, { tipo: 'cantarFlor' });
    p = hacer(p, 1, { tipo: 'contraflor' });
    p = hacer(p, 0, QUIERO);
    expect(p.manoActual.flor.ganador).toBe(0);
  });

  it('caso 42: jugando sin flor, no existe la opción de cantarla', () => {
    const p = partida(flor38, sinFlor);
    expect(puede(p, 0, { tipo: 'cantarFlor' })).toBe(false);
  });

  it('"con flor me achico" vale 4 ante la flor y 6 ante la contraflor al resto', () => {
    let p = partida(flor38, flor26, conFlor);
    p = hacer(p, 0, { tipo: 'cantarFlor' });
    const achico = hacer(p, 1, NO_QUIERO);
    expect(achico.manoActual.flor.puntos).toBe(4);
    expect(achico.manoActual.flor.ganador).toBe(0);
    p = hacer(p, 1, { tipo: 'contraflorAlResto' });
    p = hacer(p, 0, NO_QUIERO);
    expect(p.manoActual.flor.puntos).toBe(6);
    expect(p.manoActual.flor.ganador).toBe(1);
  });
});

describe('truco (REGLAS 6)', () => {
  const a: Carta[] = [c(1, 'espada'), c(4, 'copa'), c(5, 'copa')];
  const b: Carta[] = [c(4, 'oro'), c(5, 'oro'), c(6, 'basto')];

  it('caso 44: truco querido vale 2, no querido 1', () => {
    let p = partida(a, b);
    p = hacer(p, 0, TRUCO);
    const noQuerido = hacer(p, 1, NO_QUIERO);
    expect(noQuerido.manoActual.resumen!.puntosTruco).toBe(1);
    expect(noQuerido.manoActual.resumen!.ganadorTruco).toBe(0);
    p = hacer(p, 1, QUIERO);
    expect(p.manoActual.truco.nivel).toBe(1);
    p = hacer(p, 0, MAZO);
    expect(p.manoActual.resumen!.puntosTruco).toBe(2);
  });

  it('caso 45: retruco no querido vale 2 y vale cuatro querido vale 4', () => {
    let p = partida(a, b);
    p = hacer(p, 0, TRUCO);
    p = hacer(p, 1, TRUCO); // quiero retruco
    expect(p.manoActual.truco.nivel).toBe(1);
    expect(p.manoActual.truco.pendiente?.nivel).toBe(2);
    const noQuerido = hacer(p, 0, NO_QUIERO);
    expect(noQuerido.manoActual.resumen!.puntosTruco).toBe(2);
    p = hacer(p, 0, TRUCO); // quiero vale cuatro
    p = hacer(p, 1, QUIERO);
    expect(p.manoActual.truco.nivel).toBe(3);
    p = jugar(p, 0, c(1, 'espada')); // gana 0
    p = jugar(p, 1, c(4, 'oro'));
    p = jugar(p, 0, c(4, 'copa'));
    p = jugar(p, 1, c(5, 'oro')); // gana 1
    p = jugar(p, 1, c(6, 'basto')); // gana 1 la tercera
    p = jugar(p, 0, c(5, 'copa'));
    expect(p.manoActual.resumen!.ganadorTruco).toBe(1);
    expect(p.manoActual.resumen!.puntosTruco).toBe(4);
  });

  it('caso 46: el primer canto siempre es truco (no se saltea al retruco)', () => {
    let p = partida(a, b);
    p = hacer(p, 0, TRUCO);
    expect(p.manoActual.truco.pendiente?.nivel).toBe(1);
  });

  it('caso 47: quien cantó truco no puede retrucar sobre su propio canto', () => {
    let p = partida(a, b);
    p = hacer(p, 0, TRUCO);
    p = hacer(p, 1, QUIERO);
    expect(puede(p, 0, TRUCO)).toBe(false);
  });

  it('caso 48: solo quien aceptó puede subir', () => {
    let p = partida(a, b);
    p = hacer(p, 0, TRUCO);
    p = hacer(p, 1, QUIERO);
    p = jugar(p, 0, c(4, 'copa'));
    expect(puede(p, 1, TRUCO)).toBe(true);
  });
});

describe('irse al mazo (REGLAS 7)', () => {
  const a: Carta[] = [c(1, 'espada'), c(4, 'copa'), c(5, 'copa')];
  const b: Carta[] = [c(4, 'oro'), c(5, 'oro'), c(6, 'basto')];

  it('caso 49: antes de jugar el envido, el rival suma 2', () => {
    const p = hacer(partida(a, b), 0, MAZO);
    expect(p.manoActual.resumen!.anotados).toEqual([0, 2]);
  });

  it('caso 50: después del envido y sin truco, el rival suma 1', () => {
    let p = partida(a, b);
    p = hacer(p, 0, E);
    p = hacer(p, 1, NO_QUIERO);
    p = hacer(p, 0, MAZO);
    expect(p.manoActual.resumen!.anotados).toEqual([1, 1]);
  });

  it('caso 51: con truco y retruco queridos, el rival suma 3', () => {
    let p = partida(a, b);
    p = hacer(p, 0, TRUCO);
    p = hacer(p, 1, QUIERO);
    p = jugar(p, 0, c(4, 'copa'));
    p = hacer(p, 1, TRUCO); // retruco
    p = hacer(p, 0, QUIERO);
    p = hacer(p, 1, MAZO);
    expect(p.manoActual.resumen!.anotados).toEqual([3, 0]);
  });

  it('caso 52: con truco cantado sin responder, irse al mazo es como no querer', () => {
    let p = partida(a, b);
    p = jugar(p, 0, c(4, 'copa'));
    p = jugar(p, 1, c(4, 'oro'));
    p = hacer(p, 0, TRUCO);
    p = hacer(p, 1, MAZO);
    expect(p.manoActual.resumen!.anotados).toEqual([1, 0]);
  });
});

describe('mostrar cartas y historial (REGLAS 4.7)', () => {
  const mentiroso: Carta[] = [c(5, 'oro'), c(10, 'oro'), c(1, 'espada')]; // 25
  const con33: Carta[] = [c(7, 'copa'), c(6, 'copa'), c(4, 'oro')];

  function manoConMentira(): Partido {
    let p = partida(mentiroso, con33);
    p = hacer(p, 0, E);
    p = hacer(p, 1, QUIERO);
    p = hacer(p, 0, declarar(31)); // miente: tiene 25
    p = hacer(p, 1, declarar(33));
    p = hacer(p, 0, TRUCO);
    return hacer(p, 1, NO_QUIERO); // 0 gana 1 de truco sin mostrar sus cartas
  }

  it('al terminar la mano sin sanción, cada uno anota lo suyo', () => {
    const p = manoConMentira();
    expect(p.manoActual.resumen!.sancion).toBeNull();
    expect(p.manoActual.resumen!.anotados).toEqual([1, 2]);
  });

  it('si el perdedor del envido muestra y se prueba que mintió, pierde sus puntos de la mano', () => {
    let p = manoConMentira();
    expect(puede(p, 0, { tipo: 'mostrarCartas' })).toBe(true);
    p = hacer(p, 0, { tipo: 'mostrarCartas' });
    const r = p.manoActual.resumen!;
    expect(r.sancionAlMostrar).toEqual({ jugador: 0, motivo: 'perdedorMintio', declarado: 31 });
    expect(r.anotados).toEqual([0, 3]);
    expect(p.puntos).toEqual([0, 3]);
    expect(p.manoActual.mostradas[0]).toEqual(mentiroso);
    expect(puede(p, 0, { tipo: 'mostrarCartas' })).toBe(false); // una sola vez
  });

  it('mostrar sin haber mentido no cambia los puntos', () => {
    let p = manoConMentira();
    p = hacer(p, 1, { tipo: 'mostrarCartas' });
    expect(p.manoActual.resumen!.sancionAlMostrar).toBeNull();
    expect(p.puntos).toEqual([1, 2]);
  });

  it('no se puede mostrar si la mano cerró un chico', () => {
    let p = partida(mentiroso, con33, { puntos: [29, 0] });
    p = hacer(p, 0, TRUCO);
    p = hacer(p, 1, NO_QUIERO);
    expect(p.manoActual.resumen!.chicoGanadoPor).toBe(0);
    expect(puede(p, 1, { tipo: 'mostrarCartas' })).toBe(false);
  });

  it('el historial público registra cada acción en orden', () => {
    const p = manoConMentira();
    expect(p.manoActual.historial.map((e) => `${e.jugador}:${e.accion.tipo}`)).toEqual([
      '0:cantarEnvido',
      '1:quiero',
      '0:declararEnvido',
      '1:declararEnvido',
      '0:cantarTruco',
      '1:noQuiero',
    ]);
  });
});

describe('partido (REGLAS 2)', () => {
  const a: Carta[] = [c(1, 'espada'), c(4, 'copa'), c(5, 'copa')];
  const b: Carta[] = [c(4, 'oro'), c(5, 'oro'), c(6, 'basto')];

  it('nadie puede actuar fuera de su turno', () => {
    const p = partida(a, b, { puntos: [29, 3], chicos: [1, 1] });
    expect(aplicarAccion(p, 1, MAZO).ok).toBe(false);
  });

  it('caso 53 (bis): el que llega a 30 con un chico ganado gana el partido', () => {
    let p = partida(a, b, { puntos: [29, 3], chicos: [1, 0] });
    p = hacer(p, 0, TRUCO);
    p = hacer(p, 1, NO_QUIERO);
    expect(p.manoActual.resumen!.chicoGanadoPor).toBe(0);
    expect(p.chicos).toEqual([2, 0]);
    expect(p.ganador).toBe(0);
    expect(fase(p)).toBe('partidoTerminado');
    expect(accionesLegales(p, 0)).toEqual([]);
  });

  it('chico nuevo: se reinician los puntos y el reparto sigue alternándose', () => {
    let p = partida(a, b, { puntos: [29, 3], chicos: [0, 0] });
    p = hacer(p, 0, TRUCO);
    p = hacer(p, 1, NO_QUIERO);
    expect(p.chicos).toEqual([1, 0]);
    const repartidorAntes = p.repartidor;
    p = hacer(p, 0, { tipo: 'repartir' });
    expect(p.puntos).toEqual([0, 0]);
    expect(p.repartidor).toBe(otro(repartidorAntes));
  });

  it('caso 54: a 30, con 16 se entra en buenas', () => {
    expect(estaEnMalas(15)).toBe(true);
    expect(estaEnMalas(16)).toBe(false);
  });

  it('caso 55: el envido se anota antes que el truco y define el chico: la mano termina ahí', () => {
    let p = partida([c(7, 'copa'), c(6, 'copa'), c(4, 'espada')], [c(1, 'espada'), c(1, 'basto'), c(4, 'oro')], {
      puntos: [28, 27],
    });
    p = hacer(p, 0, E);
    p = hacer(p, 1, QUIERO);
    p = hacer(p, 0, declarar(33));
    p = hacer(p, 1, SON_BUENAS);
    const r = p.manoActual.resumen!;
    expect(r.motivo).toBe('envidoDefineChico');
    expect(r.chicoGanadoPor).toBe(0);
    expect(r.anotados).toEqual([2, 0]);
    expect(p.puntos).toEqual([30, 27]);
    expect(puede(p, 1, TRUCO)).toBe(false);
    expect(p.manoActual.mostradas[0]).not.toBeNull();
  });

  it('caso 62: con 29, la falta envido ganada termina el partido sin jugar el truco', () => {
    let p = partida([c(7, 'copa'), c(6, 'copa'), c(4, 'espada')], [c(1, 'espada'), c(1, 'basto'), c(4, 'oro')], {
      puntos: [29, 20],
      chicos: [1, 0],
    });
    p = hacer(p, 0, F);
    p = hacer(p, 1, QUIERO);
    p = hacer(p, 0, declarar(33));
    p = hacer(p, 1, SON_BUENAS);
    expect(p.ganador).toBe(0);
    expect(fase(p)).toBe('partidoTerminado');
    expect(accionesLegales(p, 1)).toEqual([]);
  });

  it('caso 63: el envido no querido que llega al chico también cierra la mano', () => {
    let p = partida(a, b, { puntos: [3, 29] });
    p = hacer(p, 0, TRUCO);
    p = hacer(p, 1, E); // el envido va primero
    p = hacer(p, 0, NO_QUIERO);
    const r = p.manoActual.resumen!;
    expect(r.chicoGanadoPor).toBe(1);
    expect(r.anotados).toEqual([0, 1]);
    expect(p.manoActual.truco.pendiente).toBeNull();
  });

  it('caso 64: envido y truco juntos: si el envido define el chico, el truco ni se canta', () => {
    let p = partida([c(7, 'copa'), c(6, 'copa'), c(4, 'espada')], [c(1, 'espada'), c(1, 'basto'), c(4, 'oro')], {
      puntos: [28, 10],
    });
    p = hacer(p, 0, { tipo: 'cantarEnvidoYTruco', canto: 'envido' });
    p = hacer(p, 1, QUIERO);
    p = hacer(p, 0, declarar(33));
    p = hacer(p, 1, SON_BUENAS);
    expect(p.manoActual.resumen!.chicoGanadoPor).toBe(0);
    expect(p.manoActual.truco.pendiente).toBeNull();
  });

  it('caso 65: si el que gana el envido mintió, no se cierra: sus puntos van al rival y se sigue', () => {
    let p = partida([c(4, 'copa'), c(5, 'oro'), c(6, 'espada')], [c(1, 'espada'), c(1, 'basto'), c(4, 'oro')], {
      puntos: [28, 10],
    });
    p = hacer(p, 0, E);
    p = hacer(p, 1, QUIERO);
    p = hacer(p, 0, declarar(33)); // tiene 6: miente
    p = hacer(p, 1, SON_BUENAS);
    expect(p.manoActual.resumen).toBeNull();
    expect(puede(p, 0, TRUCO)).toBe(true);
  });

  it('caso 56: el reparto se alterna en cada mano y el mano juega primero', () => {
    let p = crearPartido({ puntosPorChico: 30, conFlor: false }, rngDesdeNumero(5));
    for (let i = 0; i < 4; i++) {
      const m = p.manoActual;
      expect(m.jugadorMano).toBe(otro(p.repartidor));
      expect(m.turno).toBe(m.jugadorMano);
      expect(m.cartasIniciales[0]).toHaveLength(3);
      expect(m.cartasIniciales[1]).toHaveLength(3);
      const repartidor = p.repartidor;
      p = hacer(p, m.jugadorMano, MAZO);
      p = hacer(p, 0, { tipo: 'repartir' });
      expect(p.repartidor).toBe(otro(repartidor));
    }
  });
});

describe('envido y truco de una vez (REGLAS 4.8)', () => {
  const EyT = (canto: 'envido' | 'realEnvido' | 'faltaEnvido' = 'envido'): Accion => ({ tipo: 'cantarEnvidoYTruco', canto });
  const base = (extra: Parameters<typeof partida>[2] = {}) =>
    partida([c(7, 'oro'), c(6, 'oro'), c(1, 'espada')], [c(4, 'copa'), c(5, 'basto'), c(12, 'espada')], extra);

  it('se puede cantar al empezar, pero no después de jugar la primera carta ni con el truco cantado', () => {
    const p = base();
    expect(puede(p, 0, EyT())).toBe(true);
    expect(puede(p, 0, EyT('faltaEnvido'))).toBe(true);
    expect(puede(jugar(p, 0, c(1, 'espada')), 1, EyT())).toBe(true); // el pie todavía no jugó
    const conTruco = hacer(p, 0, TRUCO);
    expect(puede(conTruco, 1, EyT())).toBe(false);
  });

  it('primero se responde el envido; no querido, el truco queda cantado y se responde después', () => {
    let p = hacer(base(), 0, EyT());
    expect(fase(p)).toBe('respondiendoEnvido');
    expect(puede(p, 1, TRUCO)).toBe(false); // el truco ya lo cantó el otro
    p = hacer(p, 1, NO_QUIERO);
    expect(p.manoActual.envido.ganador).toBe(0);
    expect(p.manoActual.envido.puntos).toBe(1);
    expect(fase(p)).toBe('respondiendoTruco');
    expect(quienActua(p)).toBe(1);
    p = hacer(p, 1, NO_QUIERO);
    expect(p.manoActual.resumen?.anotados).toEqual([2, 0]); // 1 de envido + 1 de truco
  });

  it('envido querido: se declaran los puntos y recién ahí queda el truco para responder', () => {
    let p = hacer(base(), 0, EyT());
    p = hacer(p, 1, QUIERO);
    expect(fase(p)).toBe('declarandoEnvido');
    p = hacer(p, 0, { tipo: 'declararEnvido', puntos: 33 });
    p = hacer(p, 1, { tipo: 'sonBuenas' });
    expect(fase(p)).toBe('respondiendoTruco');
    p = hacer(p, 1, QUIERO);
    expect(p.manoActual.truco.nivel).toBe(1);
    expect(p.manoActual.truco.quieroDe).toBe(1);
  });

  it('si suben el envido, el truco espera hasta que se cierre la subida', () => {
    let p = hacer(base(), 0, EyT());
    p = hacer(p, 1, R);
    expect(fase(p)).toBe('respondiendoEnvido');
    p = hacer(p, 0, NO_QUIERO);
    expect(p.manoActual.envido.ganador).toBe(1);
    expect(p.manoActual.truco.pendiente).toEqual({ nivel: 1, cantor: 0 });
  });

  it('la flor anula el envido y después se responde el truco', () => {
    let p = partida([c(7, 'oro'), c(6, 'oro'), c(1, 'espada')], [c(1, 'copa'), c(2, 'copa'), c(3, 'copa')], { config: { conFlor: true } });
    p = hacer(p, 0, EyT());
    p = hacer(p, 1, { tipo: 'cantarFlor' });
    expect(p.manoActual.flor.puntos).toBe(3);
    expect(fase(p)).toBe('respondiendoTruco');
    expect(quienActua(p)).toBe(1);
  });

  it('irse al mazo sin responder: el que cantó suma el envido no querido y el truco', () => {
    let p = hacer(base(), 0, EyT());
    p = hacer(p, 1, { tipo: 'irseAlMazo' });
    expect(p.manoActual.resumen?.anotados).toEqual([2, 0]);
  });
});
