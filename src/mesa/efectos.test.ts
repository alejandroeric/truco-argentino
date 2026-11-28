import { describe, expect, it } from 'vitest';
import { aplicarAccion, c, crearPartidoConCartas, type Accion, type Jugador, type Partido } from '../motor';
import { mereceRevelacion, nivelDeEvento } from './efectos';

function paso(p: Partido, j: Jugador, a: Accion): [Partido, ReturnType<typeof nivelDeEvento>] {
  const r = aplicarAccion(p, j, a);
  if (!r.ok) throw new Error(r.error);
  return [r.partido, nivelDeEvento(p, r.partido, j, a)];
}

const base = (): Partido =>
  crearPartidoConCartas({
    cartas: [
      [c(1, 'espada'), c(4, 'copa'), c(7, 'copa')],
      [c(5, 'oro'), c(6, 'basto'), c(6, 'copa')],
    ],
    repartidor: 1,
  });

describe('niveles de efecto', () => {
  it('tirar una carta común es nivel 1; definir la ronda (y matar con un bravo) es nivel 2', () => {
    let p = base();
    let e;
    [p, e] = paso(p, 0, { tipo: 'jugarCarta', carta: c(1, 'espada') });
    expect(e).toEqual({ nivel: 1, rondaDefinida: null });
    [p, e] = paso(p, 1, { tipo: 'jugarCarta', carta: c(5, 'oro') });
    expect(e).toEqual({ nivel: 2, rondaDefinida: 0 });
  });

  it('truco querido es nivel 2; retruco querido es nivel 3', () => {
    let p = base();
    let e;
    [p, e] = paso(p, 0, { tipo: 'cantarTruco' });
    expect(e?.nivel).toBe(1);
    const [, trucoQuerido] = paso(p, 1, { tipo: 'quiero' });
    expect(trucoQuerido?.nivel).toBe(2);
    [p] = paso(p, 1, { tipo: 'cantarTruco' }); // quiero retruco
    [, e] = paso(p, 0, { tipo: 'quiero' });
    expect(e?.nivel).toBe(3);
  });

  it('falta envido querida es nivel 4 y ganar la mano es al menos nivel 3', () => {
    let p = base();
    let e;
    [p] = paso(p, 0, { tipo: 'cantarEnvido', canto: 'faltaEnvido' });
    [p, e] = paso(p, 1, { tipo: 'quiero' });
    expect(e?.nivel).toBe(4);
    [p] = paso(p, 0, { tipo: 'declararEnvido', puntos: 27 });
    [p] = paso(p, 1, { tipo: 'sonBuenas' });
    [p, e] = paso(p, 0, { tipo: 'irseAlMazo' });
    expect(e?.nivel).toBeGreaterThanOrEqual(3);
    expect(mereceRevelacion(p)).toBe(true);
  });

  it('un envido chico no merece revelación', () => {
    let p = base();
    [p] = paso(p, 0, { tipo: 'cantarEnvido', canto: 'envido' });
    [p] = paso(p, 1, { tipo: 'quiero' });
    [p] = paso(p, 0, { tipo: 'declararEnvido', puntos: 27 });
    [p] = paso(p, 1, { tipo: 'sonBuenas' });
    [p] = paso(p, 0, { tipo: 'irseAlMazo' });
    expect(mereceRevelacion(p)).toBe(false);
  });

  it('repartir y mostrar cartas no tienen efecto', () => {
    const p = base();
    expect(nivelDeEvento(p, p, 0, { tipo: 'repartir' })).toBeNull();
  });
});
