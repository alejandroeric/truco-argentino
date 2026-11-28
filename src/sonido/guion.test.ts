import { describe, expect, it } from 'vitest';
import { RETRATOS } from '../arte/catalogo';
import { grabacionesDe, MOMENTOS, PERSONAJES, versosPara } from './guion';

const ctx = { oyenteEsMujer: false, respondeTruco: false, rivalJugoUnAs: false };

describe('guion de voces', () => {
  it('los ocho personajes tienen frases para todos los momentos, cortas para el globo', () => {
    for (const r of RETRATOS) {
      for (const m of MOMENTOS) {
        const frases = PERSONAJES[r.id].frases[m];
        expect(frases.length).toBeGreaterThan(0);
        for (const f of frases) expect(f.length).toBeLessThanOrEqual(50);
      }
    }
  });

  it('cada grabación tiene un nombre de archivo distinto', () => {
    const archivos = grabacionesDe('tanguero').map((g) => g.archivo);
    expect(new Set(archivos).size).toBe(archivos.length);
  });

  it('a una mujer se le dice el verso en femenino, y el que no tiene versión no se usa', () => {
    const aEl = versosPara('envido', ctx).map((v) => v.id);
    const aElla = versosPara('envido', { ...ctx, oyenteEsMujer: true }).map((v) => v.id);
    expect(aEl).toContain('copa');
    expect(aElla).not.toContain('copa');
    const retruco = versosPara('retruco', { ...ctx, oyenteEsMujer: true });
    expect(retruco.find((v) => v.id === 'durazno')?.texto).toContain('hermana');
    expect(retruco.find((v) => v.id === 'durazno')?.archivo).toBe('verso-durazno-ella');
  });

  it('los versos con condición solo salen cuando la jugada la cumple', () => {
    expect(versosPara('retruco', ctx).map((v) => v.id)).not.toContain('primero');
    expect(versosPara('retruco', { ...ctx, respondeTruco: true }).map((v) => v.id)).toContain('primero');
    expect(versosPara('valeCuatro', ctx)).toEqual([]);
    expect(versosPara('valeCuatro', { ...ctx, rivalJugoUnAs: true })).toHaveLength(1);
  });
});
