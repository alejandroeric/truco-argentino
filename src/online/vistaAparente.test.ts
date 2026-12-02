import { describe, expect, it } from 'vitest';
import { accionesLegales, aplicarAccion, crearPartido, fase, quienActua, rngDesdeNumero, vistaDelJugador, type Jugador, type Partido } from '../motor';
import { girarVista, partidoDesdeVista } from './vistaAparente';

/** Juega partidos al azar y, en cada paso, compara lo que ve cada silla con lo que calcula la mesa. */
function recorrer(semilla: number, alPaso: (p: Partido) => void) {
  let p = crearPartido({ puntosPorChico: 15, conFlor: semilla % 2 === 0 }, rngDesdeNumero(semilla));
  let azar = semilla * 7919;
  for (let i = 0; i < 400 && fase(p) !== 'partidoTerminado'; i++) {
    alPaso(p);
    const j: Jugador = quienActua(p) ?? 0;
    const acciones = accionesLegales(p, j).filter((a) => a.tipo !== 'mostrarCartas');
    azar = (azar * 1103515245 + 12345) % 2147483648;
    const r = aplicarAccion(p, j, acciones[azar % acciones.length]!);
    if (r.ok) p = r.partido;
  }
}

describe('vista aparente (online: vos siempre en la silla 0)', () => {
  it('en la silla 1, girar deja tus cartas, tus puntos y tu turno del lado 0', () => {
    recorrer(3, (p) => {
      const v = girarVista(vistaDelJugador(p, 1));
      expect(v.yo).toBe(0);
      expect(v.misCartas).toEqual(p.manoActual.enMano[1]);
      expect(v.puntos).toEqual([p.puntos[1], p.puntos[0]]);
      const actua = quienActua(p);
      expect(v.actua).toBe(actua === null ? null : actua === 1 ? 0 : 1);
    });
  });

  it('la mesa ofrece exactamente las jugadas que el servidor permite, en las dos sillas', () => {
    for (let semilla = 1; semilla <= 12; semilla++) {
      recorrer(semilla, (p) => {
        for (const silla of [0, 1] as Jugador[]) {
          const aparente = partidoDesdeVista(girarVista(vistaDelJugador(p, silla)));
          expect(accionesLegales(aparente, 0), `semilla ${semilla}, silla ${silla}`).toEqual(accionesLegales(p, silla));
          expect(fase(aparente)).toBe(fase(p));
        }
      });
    }
  });

  it('el partido aparente nunca tiene las cartas reales del rival', () => {
    recorrer(5, (p) => {
      const aparente = partidoDesdeVista(girarVista(vistaDelJugador(p, 0)));
      const reales = p.manoActual.enMano[1].map((c) => `${c.numero}-${c.palo}`);
      const aparentes = aparente.manoActual.enMano[1].map((c) => `${c.numero}-${c.palo}`);
      expect(aparentes.length).toBe(reales.length);
      if (reales.length > 0 && !reales.includes('4-oro')) expect(aparentes).not.toEqual(reales);
    });
  });
});
