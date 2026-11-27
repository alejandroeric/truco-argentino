// Partidas completas con jugadas al azar: verifican que el motor nunca llegue a un estado
// imposible, que una partida se pueda reproducir y que la vista no filtre cartas ocultas.
import { describe, expect, it } from 'vitest';
import { idCarta } from './cartas';
import { enteroMenorQue, rngDesdeNumero, type EstadoRng } from './mezcla';
import { accionesLegales, aplicarAccion, crearPartido, fase, quienActua } from './partido';
import { CHICOS_PARA_GANAR, JUGADORES, otro, type Accion, type Config, type Jugador, type Partido } from './tipos';
import { vistaDelJugador } from './vista';

interface Jugada {
  jugador: Jugador;
  accion: Accion;
}

const CONFIGS: Config[] = [
  { puntosPorChico: 30, conFlor: false },
  { puntosPorChico: 30, conFlor: true },
  { puntosPorChico: 15, conFlor: false },
  { puntosPorChico: 15, conFlor: true },
];

function verificarInvariantes(p: Partido): void {
  const m = p.manoActual;
  // Seis cartas distintas repartidas.
  const todas = [...m.cartasIniciales[0], ...m.cartasIniciales[1]].map(idCarta);
  expect(new Set(todas).size).toBe(6);
  for (const j of JUGADORES) {
    // Cada carta está en un solo lugar: en la mano o jugada en una ronda.
    const jugadas = m.rondas.map((r) => r.cartas[j]).filter((x) => x !== null).map((x) => idCarta(x!));
    const enMano = m.enMano[j].map(idCarta);
    expect([...jugadas, ...enMano].sort()).toEqual(m.cartasIniciales[j].map(idCarta).sort());
    expect(p.puntos[j]).toBeGreaterThanOrEqual(0);
    expect(p.puntos[j]).toBeLessThanOrEqual(p.config.puntosPorChico);
    expect(p.chicos[j]).toBeLessThanOrEqual(CHICOS_PARA_GANAR);
  }
  expect(m.rondas.length).toBeLessThanOrEqual(3);
  // Si alguien tiene que actuar, tiene al menos una acción posible.
  const actua = quienActua(p);
  if (actua !== null) expect(accionesLegales(p, actua).length).toBeGreaterThan(0);
}

/** Juega una partida completa eligiendo al azar entre las acciones legales. */
function partidaAlAzar(config: Config, semilla: number, verificar: boolean): { final: Partido; jugadas: Jugada[] } {
  let p = crearPartido(config, rngDesdeNumero(semilla));
  let azar: EstadoRng = rngDesdeNumero(semilla + 1_000_000);
  const jugadas: Jugada[] = [];
  for (let paso = 0; paso < 20_000 && p.ganador === null; paso++) {
    const jugador: Jugador = quienActua(p) ?? 0;
    const acciones = accionesLegales(p, jugador);
    const [i, siguiente] = enteroMenorQue(azar, acciones.length);
    azar = siguiente;
    const accion = acciones[i]!;
    if (verificar) {
      // El otro jugador nunca puede actuar cuando no le toca (salvo repartir).
      if (fase(p) !== 'manoTerminada') expect(accionesLegales(p, otro(jugador))).toEqual([]);
    }
    const r = aplicarAccion(p, jugador, accion);
    expect(r.ok).toBe(true);
    if (!r.ok) break;
    p = r.partido;
    jugadas.push({ jugador, accion });
    if (verificar) verificarInvariantes(p);
  }
  return { final: p, jugadas };
}

describe('partidas al azar', () => {
  it('300 partidos completos sin estados imposibles, en las cuatro configuraciones', () => {
    for (let s = 0; s < 300; s++) {
      const config = CONFIGS[s % CONFIGS.length]!;
      const { final } = partidaAlAzar(config, s, true);
      expect(final.ganador).not.toBeNull();
      expect(final.chicos[final.ganador!]).toBe(CHICOS_PARA_GANAR);
    }
  }, 60_000);

  it('misma semilla y mismas jugadas => exactamente el mismo partido', () => {
    for (let s = 0; s < 20; s++) {
      const config = CONFIGS[s % CONFIGS.length]!;
      const { final, jugadas } = partidaAlAzar(config, 500 + s, false);
      let p = crearPartido(config, rngDesdeNumero(500 + s));
      for (const { jugador, accion } of jugadas) {
        const r = aplicarAccion(p, jugador, accion);
        if (!r.ok) throw new Error(r.error);
        p = r.partido;
      }
      expect(p).toEqual(final);
    }
  });

  it('la vista de un jugador nunca muestra las cartas que el rival tiene en la mano', () => {
    for (let s = 0; s < 40; s++) {
      let p = crearPartido(CONFIGS[s % CONFIGS.length]!, rngDesdeNumero(900 + s));
      let azar: EstadoRng = rngDesdeNumero(s);
      for (let paso = 0; paso < 400 && p.ganador === null; paso++) {
        if (fase(p) !== 'manoTerminada') {
          for (const yo of JUGADORES) {
            const texto = JSON.stringify(vistaDelJugador(p, yo));
            for (const oculta of p.manoActual.enMano[otro(yo)]) {
              expect(texto).not.toContain(JSON.stringify(oculta));
            }
            expect(texto).not.toContain('rng');
          }
        }
        const jugador: Jugador = quienActua(p) ?? 0;
        const acciones = accionesLegales(p, jugador);
        const [i, siguiente] = enteroMenorQue(azar, acciones.length);
        azar = siguiente;
        const r = aplicarAccion(p, jugador, acciones[i]!);
        if (!r.ok) throw new Error(r.error);
        p = r.partido;
      }
    }
  });

  it('misma semilla => mismas cartas en cada mano, aunque los jugadores decidan distinto', () => {
    // Base de las partidas duplicadas del torneo de la IA.
    const config: Config = { puntosPorChico: 30, conFlor: false };
    const semilla = rngDesdeNumero(4242);
    let a = crearPartido(config, semilla);
    let b = crearPartido(config, semilla);
    for (let mano = 0; mano < 5; mano++) {
      expect(b.manoActual.cartasIniciales).toEqual(a.manoActual.cartasIniciales);
      // En "a" el mano se va al mazo; en "b" se juega la mano a otra velocidad (canta truco y no le quieren).
      const ja = quienActua(a)!;
      let r = aplicarAccion(a, ja, { tipo: 'irseAlMazo' });
      if (!r.ok) throw new Error(r.error);
      a = r.partido;
      const jb = quienActua(b)!;
      r = aplicarAccion(b, jb, { tipo: 'cantarTruco' });
      if (!r.ok) throw new Error(r.error);
      r = aplicarAccion(r.partido, otro(jb), { tipo: 'noQuiero' });
      if (!r.ok) throw new Error(r.error);
      b = r.partido;
      for (const j of [0, 1] as const) {
        r = aplicarAccion(a, j, { tipo: 'mostrarCartas' }); // mostrar no toca la mezcla
        if (r.ok) a = r.partido;
      }
      const ra = aplicarAccion(a, 0, { tipo: 'repartir' });
      const rb = aplicarAccion(b, 0, { tipo: 'repartir' });
      if (!ra.ok || !rb.ok) throw new Error('no se pudo repartir');
      a = ra.partido;
      b = rb.partido;
    }
  });

  it('las cartas repartidas en muchas manos son siempre 6 distintas de la baraja', () => {
    const vistas = new Set<string>();
    const { final } = partidaAlAzar({ puntosPorChico: 30, conFlor: false }, 77, true);
    for (const c of [...final.manoActual.cartasIniciales[0], ...final.manoActual.cartasIniciales[1]]) {
      vistas.add(idCarta(c));
    }
    expect(vistas.size).toBe(6);
  });
});
