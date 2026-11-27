import { describe, expect, it } from 'vitest';
import { c, comparar, crearMazo, idCarta, puntosDeEnvido, puntosDeFlor, tieneFlor, valoresMostrables } from './cartas';

describe('baraja', () => {
  it('tiene 40 cartas distintas, sin 8 ni 9', () => {
    const mazo = crearMazo();
    expect(mazo).toHaveLength(40);
    expect(new Set(mazo.map(idCarta)).size).toBe(40);
    expect(mazo.some((x) => (x.numero as number) === 8 || (x.numero as number) === 9)).toBe(false);
  });
});

describe('jerarquía del truco (REGLAS 1.2)', () => {
  it('caso 1: el 1 de espada le gana a todas las demás', () => {
    const ancho = c(1, 'espada');
    for (const otra of crearMazo()) {
      if (idCarta(otra) !== idCarta(ancho)) expect(comparar(ancho, otra)).toBe(1);
    }
  });

  it('caso 2: el 1 de oro y el 1 de copa empatan', () => {
    expect(comparar(c(1, 'oro'), c(1, 'copa'))).toBe(0);
  });

  it('caso 3: el 7 de copa pierde contra un 10', () => {
    expect(comparar(c(7, 'copa'), c(10, 'basto'))).toBe(-1);
  });

  it('orden completo de los bravos', () => {
    expect(comparar(c(1, 'espada'), c(1, 'basto'))).toBe(1);
    expect(comparar(c(1, 'basto'), c(7, 'espada'))).toBe(1);
    expect(comparar(c(7, 'espada'), c(7, 'oro'))).toBe(1);
    expect(comparar(c(7, 'oro'), c(3, 'copa'))).toBe(1);
    expect(comparar(c(3, 'copa'), c(2, 'oro'))).toBe(1);
    expect(comparar(c(2, 'oro'), c(1, 'copa'))).toBe(1);
    expect(comparar(c(1, 'copa'), c(12, 'espada'))).toBe(1);
    expect(comparar(c(7, 'basto'), c(6, 'espada'))).toBe(1);
    expect(comparar(c(5, 'oro'), c(4, 'espada'))).toBe(1);
  });
});

describe('envido (REGLAS 1.3, 1.4)', () => {
  it('caso 4: 7 y 6 de copa + 1 de espada = 33', () => {
    expect(puntosDeEnvido([c(7, 'copa'), c(6, 'copa'), c(1, 'espada')])).toBe(33);
  });
  it('caso 5: 12 y 3 de oro + 5 de basto = 23', () => {
    expect(puntosDeEnvido([c(12, 'oro'), c(3, 'oro'), c(5, 'basto')])).toBe(23);
  });
  it('caso 6: 4 de oro, 6 de copa, 12 de espada = 6', () => {
    expect(puntosDeEnvido([c(4, 'oro'), c(6, 'copa'), c(12, 'espada')])).toBe(6);
  });
  it('caso 7: tres figuras de distinto palo = 0', () => {
    expect(puntosDeEnvido([c(10, 'oro'), c(11, 'copa'), c(12, 'espada')])).toBe(0);
  });
  it('caso 8: sin flor, 4, 5 y 6 de copa = 31 (las dos mayores)', () => {
    expect(puntosDeEnvido([c(4, 'copa'), c(5, 'copa'), c(6, 'copa')])).toBe(31);
  });
  it('caso 9: con flor, 4, 5 y 6 de copa = flor de 35', () => {
    const cartas = [c(4, 'copa'), c(5, 'copa'), c(6, 'copa')];
    expect(tieneFlor(cartas)).toBe(true);
    expect(puntosDeFlor(cartas)).toBe(35);
  });
  it('dos figuras del mismo palo = 20', () => {
    expect(puntosDeEnvido([c(10, 'oro'), c(12, 'oro'), c(5, 'espada')])).toBe(20);
  });
  it('valores mostrables: cada carta sola y cada par del mismo palo', () => {
    const v = valoresMostrables([c(7, 'copa'), c(1, 'copa'), c(5, 'espada')]);
    expect([...v].sort((a, b) => a - b)).toEqual([1, 5, 7, 28]);
  });
});
