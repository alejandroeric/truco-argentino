import { describe, expect, it } from 'vitest';
import { variantes } from './motor';

describe('motor de sonido', () => {
  it('encuentra las variantes de un sonido y no confunde nombres parecidos', () => {
    const rutas = [
      './archivos/efectos/golpe.ogg',
      './archivos/efectos/golpe-2.ogg',
      './archivos/efectos/golpeFuerte.ogg',
      './archivos/voces/eltanguero/truco.mp3',
    ];
    expect(variantes('efectos/golpe', rutas)).toEqual(['./archivos/efectos/golpe-2.ogg', './archivos/efectos/golpe.ogg']);
    expect(variantes('efectos/golpeFuerte', rutas)).toEqual(['./archivos/efectos/golpeFuerte.ogg']);
    expect(variantes('efectos/fosforo', rutas)).toEqual([]);
  });
});
