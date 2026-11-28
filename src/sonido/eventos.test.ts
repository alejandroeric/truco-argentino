import { describe, expect, it } from 'vitest';
import { aplicarAccion, c, crearPartidoConCartas, type Accion, type Jugador, type Partido } from '../motor';
import { nivelDeEvento } from '../mesa/efectos';
import { sonidoDeFosforos, sonidosDeJugada } from './eventos';

function paso(p: Partido, j: Jugador, a: Accion) {
  const r = aplicarAccion(p, j, a);
  if (!r.ok) throw new Error(r.error);
  return { p: r.partido, sonidos: sonidosDeJugada(p, r.partido, j, a, nivelDeEvento(p, r.partido, j, a)).map((s) => s.id) };
}

const base = (): Partido =>
  crearPartidoConCartas({
    cartas: [
      [c(4, 'copa'), c(1, 'espada'), c(7, 'copa')],
      [c(5, 'oro'), c(6, 'basto'), c(3, 'copa')],
    ],
    repartidor: 1,
  });

describe('sonidos de cada jugada', () => {
  it('una carta común se desliza; un bravo que define la ronda da un golpe', () => {
    let r = paso(base(), 0, { tipo: 'jugarCarta', carta: c(4, 'copa') });
    expect(r.sonidos).toEqual(['deslizar']);
    r = paso(r.p, 1, { tipo: 'jugarCarta', carta: c(5, 'oro') });
    expect(r.sonidos).toEqual(['deslizar']); // gana la ronda pero no es un bravo
    r = paso(r.p, 1, { tipo: 'jugarCarta', carta: c(6, 'basto') });
    r = paso(r.p, 0, { tipo: 'jugarCarta', carta: c(1, 'espada') });
    expect(r.sonidos).toContain('golpe');
  });

  it('al terminar la mano suenan los fósforos que se anotan', () => {
    const r = paso(base(), 0, { tipo: 'irseAlMazo' });
    expect(r.sonidos).toContain('fosforo');
    expect(r.sonidos).toContain('golpeFuerte'); // terminar la mano es nivel 3
  });

  it('repartir baraja; cantar no tiene efecto de sonido (lo dice la voz)', () => {
    const p = paso(base(), 0, { tipo: 'irseAlMazo' }).p;
    expect(paso(p, 0, { tipo: 'repartir' }).sonidos).toEqual(['barajar']);
    expect(paso(base(), 0, { tipo: 'cantarTruco' }).sonidos).toEqual([]);
  });

  it('pocos puntos suenan a un fósforo; muchos, a varios palitos', () => {
    expect(sonidoDeFosforos(0)).toBeNull();
    expect(sonidoDeFosforos(2)?.id).toBe('fosforo');
    expect(sonidoDeFosforos(4)?.id).toBe('fosforos');
    expect(sonidoDeFosforos(30)?.volumen).toBeLessThanOrEqual(1);
  });

  it('en una jugada de nivel 4 suena el puñetazo en la mesa', () => {
    const antes = base();
    const r = aplicarAccion(antes, 0, { tipo: 'irseAlMazo' });
    if (!r.ok) throw new Error(r.error);
    const ids = sonidosDeJugada(antes, r.partido, 0, { tipo: 'irseAlMazo' }, { nivel: 4, rondaDefinida: null }).map((x) => x.id);
    expect(ids).toContain('golpeMesa');
    expect(ids).not.toContain('golpeFuerte');
  });
});
