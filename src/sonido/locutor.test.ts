import { describe, expect, it } from 'vitest';
import { aplicarAccion, c, crearPartidoConCartas, type Accion, type Jugador, type Partido } from '../motor';
import { cantoDeAccion, dichoDeAccion, Locutor, momentosDe } from './locutor';

function hacer(p: Partido, j: Jugador, a: Accion): Partido {
  const r = aplicarAccion(p, j, a);
  if (!r.ok) throw new Error(r.error);
  return r.partido;
}
const base = (puntos: [number, number] = [0, 0]): Partido =>
  crearPartidoConCartas({ cartas: [[c(4, 'copa'), c(1, 'espada'), c(7, 'copa')], [c(5, 'oro'), c(6, 'basto'), c(3, 'copa')]], repartidor: 1, puntos });

/** Un azar fijo: siempre devuelve el mismo número. */
const fijo = (x: number) => () => x;

describe('locutor: qué se dice en la mesa', () => {
  it('cada canto tiene su grabación: truco, retruco, números, con flor', () => {
    const p = base();
    expect(cantoDeAccion(p, { tipo: 'cantarTruco' })).toBe('truco');
    const conTruco = hacer(p, 0, { tipo: 'cantarTruco' });
    expect(cantoDeAccion(conTruco, { tipo: 'cantarTruco' })).toBe('retruco');
    expect(cantoDeAccion(p, { tipo: 'cantarEnvidoYTruco', canto: 'faltaEnvido' })).toBe('faltaEnvidoYTruco');
    expect(dichoDeAccion(p, 0, { tipo: 'declararEnvido', puntos: 27 }, '27')?.archivo).toBe('numero-27');
    expect(cantoDeAccion(p, { tipo: 'jugarCarta', carta: c(4, 'copa') })).toBeNull();
  });

  it('si no le quieren el truco, el que cantó tiene el momento "no le quieren" antes que "gana la mano"', () => {
    const antes = hacer(base(), 0, { tipo: 'cantarTruco' });
    const despues = hacer(antes, 1, { tipo: 'noQuiero' });
    expect(momentosDe(antes, despues, 1, { tipo: 'noQuiero' }, 0)).toEqual(['noLeQuieren', 'ganaMano']);
    expect(momentosDe(antes, despues, 1, { tipo: 'noQuiero' }, 1)).toEqual(['pierdeMano']);
  });

  it('al quedar a 3 o menos del chico aparece "está por ganar" (y para el otro, "está por perder")', () => {
    const antes = hacer(base([26, 10]), 0, { tipo: 'cantarTruco' });
    const despues = hacer(antes, 1, { tipo: 'noQuiero' });
    expect(momentosDe(antes, despues, 1, { tipo: 'noQuiero' }, 0)).toContain('porGanar');
    expect(momentosDe(antes, despues, 1, { tipo: 'noQuiero' }, 1)).toContain('porPerder');
  });

  it('no habla en dos momentos seguidos ni repite una frase en el partido', () => {
    const loc = new Locutor(fijo(0), 1, 0); // siempre querría hablar
    const a = loc.frase('tanguero', ['ganaMano'], 1);
    expect(a).not.toBeNull();
    expect(loc.frase('tanguero', ['ganaMano'], 1)).toBeNull(); // acaba de hablar
    const b = loc.frase('tanguero', ['ganaMano'], 1);
    expect(b).not.toBeNull();
    expect(b!.archivo).not.toBe(a!.archivo);
    loc.frase('tanguero', [], 1);
    expect(loc.frase('tanguero', ['ganaMano'], 1)).toBeNull(); // ya dijo las dos de ese momento
  });

  it('al sentarse y al terminar el partido habla siempre', () => {
    const loc = new Locutor(fijo(0.99), 1 / 3, 0);
    expect(loc.frase('maestra', ['sentarse'], 1)?.texto).toBeTruthy();
    expect(loc.frase('maestra', ['pierdePartido'], 1)?.texto).toBeTruthy();
    expect(loc.frase('maestra', ['ganaMano'], 1)).toBeNull(); // con 0.99 no le toca
  });

  it('el verso de la IA no depende de sus cartas: con la misma jugada y el mismo azar, mismo verso', () => {
    const conAncho = crearPartidoConCartas({ cartas: [[c(4, 'copa'), c(5, 'copa'), c(6, 'oro')], [c(1, 'espada'), c(7, 'espada'), c(3, 'oro')]], repartidor: 0 });
    const conNada = crearPartidoConCartas({ cartas: [[c(4, 'copa'), c(5, 'copa'), c(6, 'oro')], [c(4, 'oro'), c(5, 'basto'), c(6, 'copa')]], repartidor: 0 });
    const truco: Accion = { tipo: 'cantarTruco' };
    const v1 = new Locutor(fijo(0.1)).versoDeLaIA(conAncho, 1, truco, false);
    const v2 = new Locutor(fijo(0.1)).versoDeLaIA(conNada, 1, truco, false);
    expect(v1).not.toBeNull();
    expect(v1).toEqual(v2);
  });

  it('a vos te ofrece los versos del canto que vas a hacer, en femenino si escucha una mujer', () => {
    const loc = new Locutor(fijo(0.5));
    const p = hacer(base(), 0, { tipo: 'cantarTruco' });
    const versos = loc.versosDisponibles(p, 1, { tipo: 'cantarTruco' }, true);
    expect(versos.map((v) => v.id)).toContain('primero'); // responde a un truco
    expect(versos.find((v) => v.id === 'durazno')?.texto).toContain('hermana');
    loc.marcarVerso('durazno');
    expect(loc.versosDisponibles(p, 1, { tipo: 'cantarTruco' }, true).map((v) => v.id)).not.toContain('durazno');
  });
});
