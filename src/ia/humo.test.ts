import { describe, expect, it } from 'vitest';
import { rngDesdeNumero } from '../motor';
import { JugadorIA } from './decision';
import { RivalAlAzar, jugarPartido } from './torneo';

describe('prueba rápida', () => {
  it('partidos completos IA contra IA sin jugadas ilegales', () => {
    for (let s = 0; s < 4; s++) {
      const a = new JugadorIA({ dificultad: 'taita', personalidad: 'laTurca' }, rngDesdeNumero(s));
      const b = new JugadorIA({ dificultad: 'canchero', personalidad: 'pibeBrian' }, rngDesdeNumero(s + 100));
      const r = jugarPartido(a, b, { puntosPorChico: 30, conFlor: s % 2 === 1 }, rngDesdeNumero(s + 200));
      console.log(`partido ${s}: gana ${r.ganador}, ${r.manos} manos, ${r.decisiones} decisiones, máx ${r.msMaximoPorDecision.toFixed(1)} ms, total ${r.msTotal.toFixed(0)} ms`);
      expect(r.ganador === 0 || r.ganador === 1).toBe(true);
    }
    const r = jugarPartido(
      new JugadorIA({ dificultad: 'dominguero', personalidad: 'doniaRosa' }, rngDesdeNumero(9)),
      new RivalAlAzar(rngDesdeNumero(10)),
      { puntosPorChico: 15, conFlor: true },
      rngDesdeNumero(11),
    );
    console.log(`dominguero vs azar: gana ${r.ganador}, ${r.manos} manos, total ${r.msTotal.toFixed(0)} ms`);
  }, 120_000);
});
