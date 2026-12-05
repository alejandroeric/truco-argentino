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

  it('a una mujer se le dice el verso en femenino', () => {
    const aEl = versosPara('faltaEnvido', ctx).find((v) => v.id === 'agrandes');
    const aElla = versosPara('faltaEnvido', { ...ctx, oyenteEsMujer: true }).find((v) => v.id === 'agrandes');
    expect(aEl?.texto).toContain('compañero');
    expect(aElla?.texto).toContain('compañera');
    expect(aElla?.archivo).toBe('verso-agrandes-ella');
  });

  it('los versos con condición solo salen cuando la jugada la cumple', () => {
    expect(versosPara('retruco', ctx).map((v) => v.id)).not.toContain('primero');
    expect(versosPara('retruco', { ...ctx, respondeTruco: true }).map((v) => v.id)).toContain('primero');
    // Sin condición: todos menos el del as.
    expect(versosPara('valeCuatro', ctx).map((v) => v.id).sort()).toEqual(['atao', 'gardel', 'matrero', 'quebracho']);
    expect(versosPara('valeCuatro', { ...ctx, rivalJugoUnAs: true }).map((v) => v.id)).toContain('as');
    // Al cantar retruco después (sin responder) salen las de "quiero retruco", no "me cantaste primero".
    expect(versosPara('retruco', ctx).map((v) => v.id).sort()).toEqual(['chiquitas', 'diablo', 'florete', 'tranquera', 'vaina']);
  });

  it('contraflor al resto con verso; contra una mujer no salen los que no riman en femenino', () => {
    expect(versosPara('contraflorAlResto', ctx).map((v) => v.id).sort()).toEqual(['jardin', 'ramito', 'tesoro', 'yuyos']);
    expect(versosPara('contraflorAlResto', { ...ctx, oyenteEsMujer: true }).map((v) => v.id).sort()).toEqual(['ramito', 'yuyos']);
    const cunada = versosPara('flor', { ...ctx, oyenteEsMujer: true }).find((v) => v.id === 'pastor')!;
    expect(cunada.texto).toContain('cuñada');
    expect(cunada.archivo).toBe('verso-pastor-ella');
  });
});
