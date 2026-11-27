import { describe, expect, it } from 'vitest';
import { crearMazo, idCarta } from './cartas';
import { mezclar, rngDesdeNumero, semillaSegura } from './mezcla';

describe('mezcla', () => {
  it('no pierde ni duplica cartas', () => {
    const [mezclado] = mezclar(crearMazo(), rngDesdeNumero(7));
    expect(mezclado).toHaveLength(40);
    expect(new Set(mezclado.map(idCarta)).size).toBe(40);
  });

  it('misma semilla => misma mezcla (partidas reproducibles)', () => {
    const [a] = mezclar(crearMazo(), rngDesdeNumero(123));
    const [b] = mezclar(crearMazo(), rngDesdeNumero(123));
    const [x] = mezclar(crearMazo(), rngDesdeNumero(124));
    expect(a.map(idCarta)).toEqual(b.map(idCarta));
    expect(a.map(idCarta)).not.toEqual(x.map(idCarta));
  });

  it('la semilla segura da valores distintos cada vez', () => {
    expect(semillaSegura()).not.toEqual(semillaSegura());
  });

  it('las 24 órdenes de 4 elementos salen con la misma frecuencia (chi cuadrado)', () => {
    const conteo = new Map<string, number>();
    let e = rngDesdeNumero(2026);
    const veces = 24_000;
    for (let i = 0; i < veces; i++) {
      const [orden, siguiente] = mezclar([0, 1, 2, 3], e);
      e = siguiente;
      const clave = orden.join('');
      conteo.set(clave, (conteo.get(clave) ?? 0) + 1);
    }
    expect(conteo.size).toBe(24);
    const esperado = veces / 24;
    let chi = 0;
    for (const n of conteo.values()) chi += (n - esperado) ** 2 / esperado;
    // 23 grados de libertad: más de ~41.6 indicaría sesgo (p < 0,01).
    expect(chi).toBeLessThan(41.6);
  });

  it('cada carta cae en cada posición con la misma frecuencia (chi cuadrado)', () => {
    const mazo = crearMazo();
    const veces = 40_000;
    // conteo[posicion][carta]
    const conteo = Array.from({ length: 40 }, () => new Array<number>(40).fill(0));
    let e = rngDesdeNumero(99);
    for (let i = 0; i < veces; i++) {
      const [mezclado, siguiente] = mezclar(mazo.map((_, k) => k), e);
      e = siguiente;
      mezclado.forEach((carta, pos) => conteo[pos]![carta]!++);
    }
    const esperado = veces / 40;
    for (const pos of [0, 1, 2, 3, 4, 5, 20, 39]) {
      let chi = 0;
      for (const n of conteo[pos]!) chi += (n - esperado) ** 2 / esperado;
      // 39 grados de libertad: más de ~62.4 indicaría sesgo (p < 0,01).
      expect(chi).toBeLessThan(62.4);
    }
  });
});
