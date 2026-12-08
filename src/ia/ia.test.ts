// Tests de la IA (Fase 2): deducción, escenarios del prompt, emociones, imprevisibilidad,
// juego limpio y tiempo. La IA es el jugador 1 en todos los escenarios.
import { describe, expect, it } from 'vitest';
import {
  aplicarAccion,
  c,
  crearMazo,
  crearPartidoConCartas,
  jerarquia,
  mezclar,
  rngDesdeNumero,
  vistaDelJugador,
  type Accion,
  type Carta,
  type Config,
  type Jugador,
  type Partido,
} from '../motor';
import { JugadorIA, type ConfigIA } from './decision';
import { certeza, deducir, probCarta, probEnvido } from './deduccion';
import { ganadorDeRondas } from './fuerza';
import { interpretarHistorial } from './historial';
import { probGanarChico, utilidad } from './marcador';
import { HABILIDADES, PERSONALIDADES } from './niveles';
import { aprender, crearMemoria } from './perfil';
import type { Dificultad, IdPersonalidad, MemoriaIA } from './tipos';

const IA: Jugador = 1;
const NIVELES: Dificultad[] = ['dominguero', 'canchero', 'taita'];
const PERS = Object.keys(PERSONALIDADES) as IdPersonalidad[];

type Paso = [Jugador, Accion];

/** Arma una partida con cartas elegidas y le aplica una lista de jugadas. */
function escenario(
  cartas0: Carta[],
  cartas1: Carta[],
  pasos: Paso[] = [],
  extra: { repartidor?: Jugador; puntos?: [number, number]; config?: Partial<Config> } = {},
): Partido {
  let p = crearPartidoConCartas({ cartas: [cartas0, cartas1], repartidor: extra.repartidor ?? 1, ...extra });
  for (const [j, a] of pasos) {
    const r = aplicarAccion(p, j, a);
    if (!r.ok) throw new Error(r.error);
    p = r.partido;
  }
  return p;
}

const jugar = (carta: Carta): Accion => ({ tipo: 'jugarCarta', carta });
const E: Accion = { tipo: 'cantarEnvido', canto: 'envido' };
const FALTA: Accion = { tipo: 'cantarEnvido', canto: 'faltaEnvido' };
const TRUCO: Accion = { tipo: 'cantarTruco' };
const QUIERO: Accion = { tipo: 'quiero' };
const declarar = (puntos: number): Accion => ({ tipo: 'declararEnvido', puntos });

function ia(dificultad: Dificultad, personalidad: IdPersonalidad = 'laTurca', semilla = 1, memoria?: MemoriaIA): JugadorIA {
  const jugador = new JugadorIA({ dificultad, personalidad }, rngDesdeNumero(semilla));
  if (memoria) jugador.memoria = structuredClone(memoria);
  return jugador;
}

/** Cuántas veces (sobre `n` semillas) la IA elige una acción de cierto tipo. */
function frecuencia(p: Partido, config: ConfigIA, tipo: Accion['tipo'], n: number, memoria?: MemoriaIA): number {
  let veces = 0;
  for (let s = 0; s < n; s++) {
    if (ia(config.dificultad, config.personalidad, s, memoria).decidir(vistaDelJugador(p, IA)).tipo === tipo) veces++;
  }
  return veces / n;
}

describe('deducción de cartas', () => {
  const taita = HABILIDADES.taita;
  const pers = PERSONALIDADES.laTurca;

  // La cuenta da ~49%: hay otras manos que suman 27 sin el 7 de espada (7 y figura de otro palo,
  // 4 y 3, 5 y 2, 6 y 1 del mismo palo). Es la carta más probable por mucho, pero no "casi segura".
  it('cantó 27 y tiró el 10 de espada: el 7 de espada es, por mucho, la carta más probable', () => {
    const p = escenario(
      [c(10, 'espada'), c(7, 'espada'), c(4, 'copa')],
      [c(5, 'oro'), c(6, 'basto'), c(12, 'copa')],
      [[0, E], [1, QUIERO], [0, declarar(27)], [1, { tipo: 'sonBuenas' }], [0, jugar(c(10, 'espada'))]],
    );
    const cre = deducir(vistaDelJugador(p, IA), crearMemoria(), taita, pers);
    const p7 = probCarta(cre, c(7, 'espada'));
    expect(p7).toBeGreaterThan(0.4);
    for (const otra of crearMazo()) {
      if (otra.numero === 10 && otra.palo === 'espada') continue; // ya la jugó
      if (!(otra.numero === 7 && otra.palo === 'espada')) expect(probCarta(cre, otra) * 5).toBeLessThan(p7);
    }
  });

  it('cantó 33 y tiró el 6 de copa: el 7 de copa es muy probable', () => {
    const p = escenario(
      [c(6, 'copa'), c(7, 'copa'), c(1, 'espada')],
      [c(5, 'oro'), c(4, 'basto'), c(12, 'oro')],
      [[0, E], [1, QUIERO], [0, declarar(33)], [1, { tipo: 'sonBuenas' }], [0, jugar(c(6, 'copa'))]],
    );
    const cre = deducir(vistaDelJugador(p, IA), crearMemoria(), taita, pers);
    expect(certeza(probCarta(cre, c(7, 'copa')))).toBe('muy probable');
  });

  it('las cartas que se ven quedan descartadas con certeza', () => {
    const p = escenario([c(1, 'espada'), c(2, 'oro'), c(3, 'copa')], [c(7, 'oro'), c(6, 'basto'), c(12, 'copa')]);
    const cre = deducir(vistaDelJugador(p, IA), crearMemoria(), taita, pers);
    expect(probCarta(cre, c(7, 'oro'))).toBe(0);
    expect(certeza(probCarta(cre, c(7, 'oro')))).toBe('descartada');
  });

  it('dijo "son buenas" ante un 30: casi seguro no tiene más de 30', () => {
    const p = escenario(
      [c(7, 'oro'), c(3, 'oro'), c(1, 'espada')],
      [c(5, 'copa'), c(4, 'basto'), c(12, 'oro')],
      [[0, E], [1, QUIERO], [0, declarar(30)], [1, { tipo: 'sonBuenas' }]],
      { repartidor: 1 },
    );
    // La IA (jugador 0 acá) mira al rival, que dijo "son buenas".
    const cre = deducir(vistaDelJugador(p, 0), crearMemoria(), taita, pers);
    expect(probEnvido(cre, (e) => e > 30)).toBeLessThan(0.1);
  });

  it('31 no siempre lleva un 7: puede ser 6 y 5 del mismo palo', () => {
    const p = escenario(
      [c(6, 'copa'), c(5, 'copa'), c(1, 'espada')],
      [c(4, 'oro'), c(4, 'basto'), c(12, 'oro')],
      [[0, E], [1, QUIERO], [0, declarar(31)], [1, { tipo: 'sonBuenas' }]],
    );
    const cre = deducir(vistaDelJugador(p, IA), crearMemoria(), taita, pers);
    const algunSiete = ['espada', 'basto', 'oro', 'copa'].reduce(
      (s, palo) => s + probCarta(cre, { numero: 7, palo: palo as Carta['palo'] }),
      0,
    );
    expect(algunSiete).toBeLessThan(0.95);
    expect(probCarta(cre, c(6, 'copa'))).toBeGreaterThan(0.05);
  });

  it('el Dominguero no hace la cuenta del envido', () => {
    const p = escenario(
      [c(10, 'espada'), c(7, 'espada'), c(4, 'copa')],
      [c(5, 'oro'), c(6, 'basto'), c(12, 'copa')],
      [[0, E], [1, QUIERO], [0, declarar(27)], [1, { tipo: 'sonBuenas' }], [0, jugar(c(10, 'espada'))]],
    );
    const cre = deducir(vistaDelJugador(p, IA), crearMemoria(), HABILIDADES.dominguero, pers);
    expect(probCarta(cre, c(7, 'espada'))).toBeLessThan(0.2);
  });
});

describe('escenarios del prompt', () => {
  it('con 33 acepta la falta envido (todos los niveles y personalidades)', () => {
    const p = escenario([c(5, 'oro'), c(4, 'basto'), c(12, 'oro')], [c(7, 'copa'), c(6, 'copa'), c(1, 'espada')], [[0, FALTA]]);
    for (const dificultad of NIVELES) {
      for (const personalidad of PERS) {
        expect(frecuencia(p, { dificultad, personalidad }, 'quiero', 15)).toBe(1);
      }
    }
  });

  it('cortesía: no le canta truco a un 4 en la ronda que define', () => {
    // r1 la gana la IA (3 contra 5), r2 el rival (ancho contra 7), r3 el rival abre con un 4.
    const p = escenario(
      [c(5, 'copa'), c(1, 'espada'), c(4, 'oro')],
      [c(3, 'oro'), c(7, 'copa'), c(2, 'basto')],
      [[0, jugar(c(5, 'copa'))], [1, jugar(c(3, 'oro'))], [1, jugar(c(7, 'copa'))], [0, jugar(c(1, 'espada'))], [0, jugar(c(4, 'oro'))]],
    );
    for (const dificultad of NIVELES) {
      for (const personalidad of PERS) {
        expect(frecuencia(p, { dificultad, personalidad }, 'cantarTruco', 20)).toBe(0);
      }
    }
  });

  it('con el rival a un punto de ganar no tira envidos con poco', () => {
    const p = escenario([c(5, 'oro'), c(10, 'basto'), c(12, 'oro')], [c(4, 'copa'), c(2, 'espada'), c(11, 'oro')], [], {
      repartidor: 0, // la IA es mano y decide primero
      puntos: [29, 12],
    });
    for (const dificultad of ['canchero', 'taita'] as const) {
      for (const personalidad of PERS) {
        expect(frecuencia(p, { dificultad, personalidad }, 'cantarEnvido', 40)).toBe(0);
      }
    }
  });

  it('nunca devuelve una jugada ilegal', () => {
    let azar = rngDesdeNumero(3);
    for (let s = 0; s < 60; s++) {
      const [mazo, siguiente] = mezclar(crearMazo(), azar);
      azar = siguiente;
      const p = escenario(mazo.slice(0, 3), mazo.slice(3, 6), [], { repartidor: (s % 2) as Jugador, config: { conFlor: s % 3 === 0 } });
      const v = vistaDelJugador(p, IA);
      if (v.actua !== IA) continue;
      for (const dificultad of NIVELES) {
        const accion = ia(dificultad, PERS[s % 4], s).decidir(v);
        expect(aplicarAccion(p, IA, accion).ok).toBe(true);
      }
    }
  });
});

describe('envido y truco de una vez (REGLAS 4.8)', () => {
  const manoIA = (puntos: [number, number]) =>
    escenario([c(5, 'oro'), c(4, 'basto'), c(12, 'oro')], [c(7, 'copa'), c(6, 'copa'), c(1, 'espada')], [], { repartidor: 0, puntos });

  it('lo usa mucho más cuando va perdiendo por mucho', () => {
    for (const dificultad of ['canchero', 'taita'] as const) {
      let atras = 0;
      let parejo = 0;
      for (const personalidad of PERS) {
        atras += frecuencia(manoIA([24, 6]), { dificultad, personalidad }, 'cantarEnvidoYTruco', 40);
        parejo += frecuencia(manoIA([10, 10]), { dificultad, personalidad }, 'cantarEnvidoYTruco', 40);
      }
      expect(atras / PERS.length).toBeGreaterThan(0.2);
      expect(atras).toBeGreaterThan(parejo * 1.5);
    }
  });

  it('responde primero el envido y después el truco, siempre con jugadas legales', () => {
    const EyT: Accion = { tipo: 'cantarEnvidoYTruco', canto: 'envido' };
    for (const dificultad of NIVELES) {
      for (const personalidad of PERS) {
        let p = escenario([c(5, 'oro'), c(4, 'basto'), c(12, 'oro')], [c(7, 'copa'), c(2, 'basto'), c(11, 'espada')], [[0, EyT]]);
        for (let paso = 0; paso < 6 && !p.manoActual.resumen; paso++) {
          const v = vistaDelJugador(p, IA);
          if (v.actua !== IA) {
            // el jugador 0 declara o responde lo mínimo para seguir
            const legales = vistaDelJugador(p, 0).acciones;
            const r = aplicarAccion(p, 0, legales.find((a) => a.tipo === 'declararEnvido' || a.tipo === 'sonBuenas' || a.tipo === 'jugarCarta') ?? legales[0]!);
            if (!r.ok) throw new Error(r.error);
            p = r.partido;
            continue;
          }
          const accion = ia(dificultad, personalidad, paso).decidir(v);
          const r = aplicarAccion(p, IA, accion);
          expect(r.ok).toBe(true);
          if (!r.ok) break;
          p = r.partido;
        }
        expect(p.manoActual.envido.estado).not.toBe('pendiente');
      }
    }
  });
});

describe('lectura del rival y emociones (Taita)', () => {
  /** Manos medianas para la IA: el rival (mano) le canta truco antes de jugar. */
  function manosDePrueba(n: number): Partido[] {
    const partidas: Partido[] = [];
    let azar = rngDesdeNumero(77);
    while (partidas.length < n) {
      const [mazo, siguiente] = mezclar(crearMazo(), azar);
      azar = siguiente;
      partidas.push(escenario(mazo.slice(0, 3), mazo.slice(3, 6), [[0, TRUCO]]));
    }
    return partidas;
  }

  function vecesQueQuiere(memoria: MemoriaIA): number {
    let total = 0;
    for (const [i, p] of manosDePrueba(60).entries()) {
      const accion = ia('taita', 'donCarmelo', i, memoria).decidir(vistaDelJugador(p, IA));
      if (accion.tipo === 'quiero' || accion.tipo === 'cantarTruco') total++;
    }
    return total;
  }

  it('contra un rival caliente quiere el truco con menos cartas', () => {
    const neutral = crearMemoria();
    const caliente = crearMemoria();
    caliente.perfil.calienteManos = 2;
    expect(vecesQueQuiere(caliente)).toBeGreaterThan(vecesQueQuiere(neutral));
  });

  it('detecta que lo apuran: contra quien canta truco siempre y miente, quiere con menos', () => {
    const tranquilo = crearMemoria();
    tranquilo.perfil.manosObservadas = 5;
    const apurador = crearMemoria();
    Object.assign(apurador.perfil, { manosObservadas: 5, manosConTruco: 5, trucoVerificados: 5, trucoMentiras: 3 });
    expect(vecesQueQuiere(apurador)).toBeGreaterThan(vecesQueQuiere(tranquilo));
  });

  it('va más a la pesca contra un rival caliente', () => {
    // La IA es mano con 31 de envido.
    const p = escenario([c(4, 'oro'), c(10, 'basto'), c(12, 'espada')], [c(7, 'copa'), c(4, 'copa'), c(1, 'basto')], [], {
      repartidor: 0,
    });
    const caliente = crearMemoria();
    caliente.perfil.calienteManos = 2;
    const n = 200;
    const callaNeutral = 1 - frecuencia(p, { dificultad: 'taita', personalidad: 'laTurca' }, 'cantarEnvido', n);
    const callaCaliente = 1 - frecuencia(p, { dificultad: 'taita', personalidad: 'laTurca' }, 'cantarEnvido', n, caliente);
    expect(callaCaliente).toBeGreaterThan(callaNeutral);
    expect(callaNeutral).toBeGreaterThan(0); // a veces va a la pesca
  });
});

describe('imprevisibilidad (jugador lector)', () => {
  // La IA es mano con cartas flojas y ganó la primera: momento típico para mentir con el truco.
  const p = escenario(
    [c(12, 'oro'), c(6, 'basto'), c(4, 'basto')],
    [c(3, 'oro'), c(4, 'copa'), c(5, 'espada')],
    [[1, jugar(c(3, 'oro'))], [0, jugar(c(12, 'oro'))]],
    { repartidor: 0 },
  );

  it('el Taita no repite patrón: un lector no adivina más del 80%', () => {
    const canta = frecuencia(p, { dificultad: 'taita', personalidad: 'laTurca' }, 'cantarTruco', 300);
    const aciertoDelLector = Math.max(canta, 1 - canta);
    expect(aciertoDelLector).toBeLessThanOrEqual(0.8);
  });

  it('el Dominguero miente de forma obvia: siempre después de ganar primera', () => {
    const canta = frecuencia(p, { dificultad: 'dominguero', personalidad: 'laTurca' }, 'cantarTruco', 300);
    expect(canta).toBeGreaterThanOrEqual(0.85);
  });
});

describe('picarse y mostrar cartas', () => {
  /** El rival (0) canta truco con cartas malas, la IA no quiere y el rival muestra. */
  function manoBoqueada(): Partido {
    let p = escenario(
      [c(4, 'oro'), c(5, 'basto'), c(6, 'copa')],
      [c(3, 'oro'), c(12, 'copa'), c(11, 'espada')],
      [[0, E], [1, { tipo: 'noQuiero' }], [0, TRUCO], [1, { tipo: 'noQuiero' }]],
    );
    const r = aplicarAccion(p, 0, { tipo: 'mostrarCartas' });
    if (!r.ok) throw new Error(r.error);
    p = r.partido;
    return p;
  }

  it('el Dominguero se pica de verdad; el Taita solo lo actúa', () => {
    const v = vistaDelJugador(manoBoqueada(), IA);
    let picadosDominguero = 0;
    for (let s = 0; s < 20; s++) {
      const m = aprender(crearMemoria(), v, HABILIDADES.dominguero, PERSONALIDADES.doniaRosa, s / 20);
      if (m.picado > 0) picadosDominguero++;
    }
    expect(picadosDominguero).toBeGreaterThan(0);
    const taita = aprender(crearMemoria(), v, HABILIDADES.taita, PERSONALIDADES.doniaRosa, 0);
    expect(taita.picado).toBe(0);
    expect(taita.picadoActuado).toBeGreaterThan(0);
    expect(taita.perfil.trucoMentiras).toBe(1); // y anota que le mintieron
  });

  it('la IA boquea solo cuando ganó mintiendo', () => {
    // La IA (1) canta truco con cartas malas y el rival no quiere.
    const p = escenario(
      [c(3, 'oro'), c(12, 'copa'), c(11, 'espada')],
      [c(4, 'oro'), c(5, 'basto'), c(6, 'copa')],
      [[1, TRUCO], [0, { tipo: 'noQuiero' }]],
      { repartidor: 0 },
    );
    const v = vistaDelJugador(p, IA);
    let muestra = 0;
    for (let s = 0; s < 50; s++) if (ia('canchero', 'doniaRosa', s).quiereMostrar(v)) muestra++;
    expect(muestra).toBeGreaterThan(0);
    // Con cartas buenas no tiene nada que boquear.
    const conBuenas = escenario(
      [c(4, 'oro'), c(5, 'basto'), c(6, 'copa')],
      [c(1, 'espada'), c(1, 'basto'), c(7, 'espada')],
      [[1, TRUCO], [0, { tipo: 'noQuiero' }]],
      { repartidor: 0 },
    );
    for (let s = 0; s < 50; s++) expect(ia('canchero', 'doniaRosa', s).quiereMostrar(vistaDelJugador(conBuenas, IA))).toBe(false);
  });
});

describe('juego limpio', () => {
  it('con la misma información pública decide lo mismo, tenga el rival las cartas que tenga', () => {
    const mias = [c(7, 'oro'), c(3, 'copa'), c(5, 'espada')];
    const a = escenario([c(1, 'espada'), c(1, 'basto'), c(7, 'espada')], mias, [], { repartidor: 0 });
    const b = escenario([c(4, 'copa'), c(5, 'basto'), c(6, 'oro')], mias, [], { repartidor: 0 });
    expect(JSON.stringify(vistaDelJugador(a, IA))).toBe(JSON.stringify(vistaDelJugador(b, IA)));
    for (const dificultad of NIVELES) {
      for (let s = 0; s < 10; s++) {
        expect(ia(dificultad, 'pibeBrian', s).decidir(vistaDelJugador(a, IA))).toEqual(
          ia(dificultad, 'pibeBrian', s).decidir(vistaDelJugador(b, IA)),
        );
      }
    }
  });
});

describe('tiempo', () => {
  it('decide rápido incluso al principio de la mano (lo más pesado)', () => {
    let azar = rngDesdeNumero(5);
    const tiempos: number[] = [];
    for (let s = 0; s < 30; s++) {
      const [mazo, siguiente] = mezclar(crearMazo(), azar);
      azar = siguiente;
      const p = escenario(mazo.slice(0, 3), mazo.slice(3, 6), [], { repartidor: 0 });
      const v = vistaDelJugador(p, IA);
      const t0 = performance.now();
      ia('taita', 'laTurca', s).decidir(v);
      tiempos.push(performance.now() - t0);
    }
    const promedio = tiempos.reduce((a, b) => a + b, 0) / tiempos.length;
    expect(promedio).toBeLessThan(60);
    expect(Math.max(...tiempos)).toBeLessThan(300);
  });
});

describe('piezas', () => {
  it('marcador: con el mismo puntaje es 50%, y sumar puntos siempre ayuda', () => {
    expect(probGanarChico(10, 10, 30)).toBeCloseTo(0.5, 5);
    const m = { yo: 0 as Jugador, puntos: [20, 25] as [number, number], chicos: [0, 0] as [number, number], objetivo: 30 };
    for (const modo of ['puntos', 'chico', 'partido'] as const) {
      expect(utilidad(m, 3, 0, modo)).toBeGreaterThan(utilidad(m, 0, 0, modo));
      expect(utilidad(m, 0, 3, modo)).toBeLessThan(utilidad(m, 0, 0, modo));
    }
  });

  it('historial: distingue cantar, subir y responder', () => {
    const p = escenario(
      [c(7, 'copa'), c(6, 'copa'), c(1, 'espada')],
      [c(5, 'oro'), c(4, 'oro'), c(12, 'copa')],
      [[0, E], [1, { tipo: 'cantarEnvido', canto: 'realEnvido' }], [0, QUIERO]],
    );
    const hechos = interpretarHistorial(p.manoActual.historial);
    expect(hechos).toEqual([
      { tipo: 'cantaEnvido', jugador: 0, canto: 'envido', esSubida: false },
      { tipo: 'cantaEnvido', jugador: 1, canto: 'realEnvido', esSubida: true },
      { tipo: 'quiereEnvido', jugador: 0 },
    ]);
  });
});

describe('cantos con criterio (no por costumbre)', () => {
  // La IA es mano en manos al azar, con el tanteador parejo y los dos en las malas.
  function primerasDecisiones(dificultad: Dificultad, n: number): { envido: number; accion: Accion }[] {
    const salida: { envido: number; accion: Accion }[] = [];
    for (let i = 0; i < n; i++) {
      const [mazo] = mezclar(crearMazo(), rngDesdeNumero(i * 31 + 7));
      const mias = mazo.slice(0, 3);
      const p = escenario(mazo.slice(3, 6), mias, [], { repartidor: 0, puntos: [5, 5] });
      const ia = new JugadorIA({ dificultad, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1));
      const envido = puntosEnvidoDe(mias);
      salida.push({ envido, accion: ia.decidir(vistaDelJugador(p, IA)) });
    }
    return salida;
  }
  const puntosEnvidoDe = (cs: Carta[]): number => {
    let mejor = Math.max(...cs.map((x) => (x.numero >= 10 ? 0 : x.numero)));
    for (let a = 0; a < 3; a++)
      for (let b = a + 1; b < 3; b++)
        if (cs[a]!.palo === cs[b]!.palo) {
          const v = (x: Carta): number => (x.numero >= 10 ? 0 : x.numero);
          mejor = Math.max(mejor, 20 + v(cs[a]!) + v(cs[b]!));
        }
    return mejor;
  };
  const esFalta = (a: Accion): boolean =>
    (a.tipo === 'cantarEnvido' || a.tipo === 'cantarEnvidoYTruco') && a.canto === 'faltaEnvido';

  it('no canta falta envido con poco envido, ni en la mayoría de las manos', () => {
    for (const dif of ['canchero', 'taita'] as Dificultad[]) {
      const d = primerasDecisiones(dif, 120);
      const faltas = d.filter((x) => esFalta(x.accion));
      expect(faltas.length / d.length).toBeLessThan(0.2);
      expect(faltas.filter((x) => x.envido < 26).length).toBe(0);
    }
  });

  it('con cartas flojas muchas veces se calla: no canta en todas las manos', () => {
    const d = primerasDecisiones('canchero', 120);
    const callado = d.filter((x) => x.accion.tipo === 'jugarCarta').length / d.length;
    expect(callado).toBeGreaterThan(0.25);
  });
});

describe('uno a uno y tercera parda: gana quien ganó primera', () => {
  it('la cuenta de la IA coincide con el reglamento, gane primera el mano o el pie', () => {
    // Resultados desde la IA: 0 la gana la IA, 1 el rival, 2 parda.
    expect(ganadorDeRondas([0, 1, 2], true)).toBe(0);
    expect(ganadorDeRondas([0, 1, 2], false)).toBe(0);
    expect(ganadorDeRondas([1, 0, 2], true)).toBe(1);
    expect(ganadorDeRondas([1, 0, 2], false)).toBe(1);
  });

  it('si ganó primera y en tercera se va a empardar, la IA sabe que gana: canta truco y nunca se va al mazo', () => {
    // Vos (0) sos mano. Primera la gana la IA, segunda vos; en tercera tirás un 3. A la IA le
    // queda otro 3: empardan y gana ella por haber ganado primera.
    for (const dif of NIVELES) {
      let canta = 0;
      for (let i = 0; i < 20; i++) {
        const p = escenario([c(4, 'copa'), c(1, 'espada'), c(3, 'copa')], [c(7, 'oro'), c(5, 'basto'), c(3, 'oro')], [
          [0, { tipo: 'jugarCarta', carta: c(4, 'copa') }],
          [IA, { tipo: 'jugarCarta', carta: c(7, 'oro') }],
          [IA, { tipo: 'jugarCarta', carta: c(5, 'basto') }],
          [0, { tipo: 'jugarCarta', carta: c(1, 'espada') }],
          [0, { tipo: 'jugarCarta', carta: c(3, 'copa') }],
        ]);
        const ia = new JugadorIA({ dificultad: dif, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1));
        const accion = ia.decidir(vistaDelJugador(p, IA));
        expect(accion.tipo, `${dif}, semilla ${i}`).not.toBe('irseAlMazo');
        if (accion.tipo === 'cantarTruco') canta++;
      }
      expect(canta, dif).toBeGreaterThanOrEqual(15);
    }
  });
});

describe('con la mano ganada', () => {
  it('uno a uno, vos tirás primero en tercera y la IA tiene con qué matar: canta truco (no hay riesgo)', () => {
    // Vos (0) sos mano. Primera la gana la IA, segunda vos; en tercera tirás un 5 de copa.
    // A la IA le queda un 3: gana seguro, así que cantar truco solo puede sumar.
    const cuenta: string[] = [];
    for (const dif of NIVELES) {
      let canta = 0;
      for (let i = 0; i < 20; i++) {
        const p = escenario([c(4, 'copa'), c(1, 'espada'), c(5, 'copa')], [c(7, 'oro'), c(5, 'basto'), c(3, 'oro')], [
          [0, { tipo: 'jugarCarta', carta: c(4, 'copa') }],
          [IA, { tipo: 'jugarCarta', carta: c(7, 'oro') }],
          [IA, { tipo: 'jugarCarta', carta: c(5, 'basto') }],
          [0, { tipo: 'jugarCarta', carta: c(1, 'espada') }],
          [0, { tipo: 'jugarCarta', carta: c(5, 'copa') }],
        ]);
        const ia = new JugadorIA({ dificultad: dif, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1));
        if (ia.decidir(vistaDelJugador(p, IA)).tipo === 'cantarTruco') canta++;
      }
      cuenta.push(`${dif} ${canta}/20`);
    }
    expect(cuenta.join(', ')).toBe('dominguero 20/20, canchero 20/20, taita 20/20');
  });

  it('con el truco ya querido y la palabra en su mano, si gana seguro sube a retruco', () => {
    const cuenta: string[] = [];
    for (const dif of NIVELES) {
      let sube = 0;
      for (let i = 0; i < 20; i++) {
        const p = escenario([c(4, 'copa'), c(1, 'espada'), c(5, 'copa')], [c(7, 'oro'), c(5, 'basto'), c(3, 'oro')], [
          [0, { tipo: 'jugarCarta', carta: c(4, 'copa') }],
          [IA, { tipo: 'jugarCarta', carta: c(7, 'oro') }],
          [IA, { tipo: 'jugarCarta', carta: c(5, 'basto') }],
          [0, { tipo: 'cantarTruco' }],
          [IA, { tipo: 'quiero' }],
          [0, { tipo: 'jugarCarta', carta: c(1, 'espada') }],
          [0, { tipo: 'jugarCarta', carta: c(5, 'copa') }],
        ]);
        const ia = new JugadorIA({ dificultad: dif, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1));
        if (ia.decidir(vistaDelJugador(p, IA)).tipo === 'cantarTruco') sube++;
      }
      cuenta.push(`${dif} ${sube}/20`);
    }
    expect(cuenta.join(', ')).toBe('dominguero 20/20, canchero 20/20, taita 20/20');
  });
});

describe('farol sin sentido', () => {
  it('uno a uno, tirás el ancho de espada en tercera: la IA no retruca (sabés que ganás, no hay farol posible)', () => {
    const cuenta: string[] = [];
    for (const dif of NIVELES) {
      let sube = 0;
      for (let i = 0; i < 40; i++) {
        // Vos (0) sos mano. Primera la gana la IA; le cantás truco y quiere (la palabra queda en
        // su mano); segunda la ganás vos y en tercera tirás el ancho de espada.
        const p = escenario([c(4, 'copa'), c(3, 'espada'), c(1, 'espada')], [c(7, 'oro'), c(5, 'basto'), c(6, 'oro')], [
          [0, { tipo: 'jugarCarta', carta: c(4, 'copa') }],
          [IA, { tipo: 'jugarCarta', carta: c(7, 'oro') }],
          [IA, { tipo: 'jugarCarta', carta: c(5, 'basto') }],
          [0, { tipo: 'cantarTruco' }],
          [IA, { tipo: 'quiero' }],
          [0, { tipo: 'jugarCarta', carta: c(3, 'espada') }],
          [0, { tipo: 'jugarCarta', carta: c(1, 'espada') }],
        ]);
        const ia = new JugadorIA({ dificultad: dif, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1));
        if (ia.decidir(vistaDelJugador(p, IA)).tipo === 'cantarTruco') sube++;
      }
      cuenta.push(`${dif} ${sube}/40`);
    }
    expect(cuenta.join(', ')).toBe('dominguero 0/40, canchero 0/40, taita 0/40');
  });

  it('si tirás una carta que se puede matar (un 6), el farol sigue siendo posible', () => {
    for (const dif of ['canchero', 'taita'] as Dificultad[]) {
      let sube = 0;
      for (let i = 0; i < 40; i++) {
        const p = escenario([c(4, 'copa'), c(3, 'espada'), c(6, 'copa')], [c(7, 'oro'), c(5, 'basto'), c(4, 'oro')], [
          [0, { tipo: 'jugarCarta', carta: c(4, 'copa') }],
          [IA, { tipo: 'jugarCarta', carta: c(7, 'oro') }],
          [IA, { tipo: 'jugarCarta', carta: c(5, 'basto') }],
          [0, { tipo: 'cantarTruco' }],
          [IA, { tipo: 'quiero' }],
          [0, { tipo: 'jugarCarta', carta: c(3, 'espada') }],
          [0, { tipo: 'jugarCarta', carta: c(6, 'copa') }],
        ]);
        const ia = new JugadorIA({ dificultad: dif, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1));
        if (ia.decidir(vistaDelJugador(p, IA)).tipo === 'cantarTruco') sube++;
      }
      expect(sube, dif).toBeGreaterThan(0);
      expect(sube, dif).toBeLessThan(40);
    }
  });
});

describe('con su última carta ya en la mesa', () => {
  // Vos (0) sos mano. Primera la ganás vos, segunda la IA; la IA abre la tercera con su última carta
  // y vos le cantás truco antes de tirar la tuya.
  function tercera(ultimaDeLaIA: Carta, deLaIA: [Carta, Carta]): Partido {
    return escenario([c(3, 'espada'), c(5, 'copa'), c(6, 'oro')], [deLaIA[0], deLaIA[1], ultimaDeLaIA], [
      [0, { tipo: 'jugarCarta', carta: c(3, 'espada') }],
      [IA, { tipo: 'jugarCarta', carta: deLaIA[0] }],
      [0, { tipo: 'jugarCarta', carta: c(5, 'copa') }],
      [IA, { tipo: 'jugarCarta', carta: deLaIA[1] }],
      [IA, { tipo: 'jugarCarta', carta: ultimaDeLaIA }],
      [0, { tipo: 'cantarTruco' }],
    ]);
  }

  it('si tiró un 4 y vos ganaste primera, sabe que perdió: no quiere el truco (los tres niveles)', () => {
    const p = tercera(c(4, 'basto'), [c(2, 'oro'), c(7, 'copa')]);
    for (const dif of NIVELES) {
      for (let i = 0; i < 20; i++) {
        const ia = new JugadorIA({ dificultad: dif, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1));
        if (i % 2) ia.memoria = { ...ia.memoria, picado: 2 }; // ni picado se engaña
        expect(ia.decidir(vistaDelJugador(p, IA)).tipo, `${dif}, semilla ${i}`).toBe('noQuiero');
      }
    }
  });

  it('si tiró el ancho de espada, sabe que ganó: nunca dice que no', () => {
    const p = tercera(c(1, 'espada'), [c(2, 'oro'), c(7, 'copa')]);
    for (const dif of NIVELES) {
      for (let i = 0; i < 20; i++) {
        const ia = new JugadorIA({ dificultad: dif, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1));
        expect(['quiero', 'cantarTruco'], `${dif}, semilla ${i}`).toContain(ia.decidir(vistaDelJugador(p, IA)).tipo);
      }
    }
  });
});

describe('no regalar el chico', () => {
  it('con el rival a un punto del chico, a su falta envido le dice "quiero" aunque no tenga nada (los tres niveles)', () => {
    // Vos (0) tenés 29 y cantás falta envido. La IA tiene 4 de envido: si no quiere, vos sumás 1 y ganás.
    const p = escenario([c(7, 'copa'), c(6, 'copa'), c(1, 'espada')], [c(4, 'oro'), c(12, 'basto'), c(2, 'espada')], [[0, FALTA]], { puntos: [29, 12] });
    for (const dif of NIVELES) {
      for (let i = 0; i < 20; i++) {
        const ia = new JugadorIA({ dificultad: dif, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1));
        expect(['quiero', 'cantarEnvido'], `${dif}, semilla ${i}`).toContain(ia.decidir(vistaDelJugador(p, IA)).tipo);
      }
    }
  });

  it('con el rival a un punto, a su truco nunca le dice que no', () => {
    const p = escenario([c(1, 'espada'), c(1, 'basto'), c(7, 'espada')], [c(4, 'oro'), c(5, 'basto'), c(6, 'copa')], [[0, { tipo: 'cantarTruco' }]], { puntos: [29, 12] });
    for (const dif of NIVELES) {
      for (let i = 0; i < 20; i++) {
        const ia = new JugadorIA({ dificultad: dif, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1));
        expect(ia.decidir(vistaDelJugador(p, IA)).tipo, `${dif}, semilla ${i}`).not.toBe('noQuiero');
      }
    }
  });
});

describe('después de una parda', () => {
  it('si empieza la segunda, juega su carta más alta: ahí se define la mano (los tres niveles)', () => {
    for (const dif of NIVELES) {
      let casos = 0;
      for (let i = 0; i < 200 && casos < 40; i++) {
        const [mazo] = mezclar(crearMazo(), rngDesdeNumero(i * 17 + 3));
        const a = mazo[0]!;
        const b = mazo.slice(1).find((x) => jerarquia(x) === jerarquia(a));
        if (!b) continue;
        const resto = mazo.slice(1).filter((x) => x !== b);
        const mias = [b, resto[0]!, resto[1]!];
        if (jerarquia(mias[1]!) === jerarquia(mias[2]!)) continue;
        // La IA es mano: juega primero, empardan y le toca empezar la segunda.
        const p = escenario([a, resto[2]!, resto[3]!], mias, [
          [IA, { tipo: 'jugarCarta', carta: b }],
          [0, { tipo: 'jugarCarta', carta: a }],
        ], { repartidor: 0 });
        const accion = new JugadorIA({ dificultad: dif, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1)).decidir(vistaDelJugador(p, IA));
        if (accion.tipo !== 'jugarCarta') continue; // a veces canta truco antes, y está bien
        casos++;
        const alta = Math.max(jerarquia(mias[1]!), jerarquia(mias[2]!));
        expect(jerarquia(accion.carta), `${dif}, caso ${i}`).toBe(alta);
      }
      expect(casos).toBeGreaterThan(20);
    }
  });
});

describe('primera ganada con el ancho de espada', () => {
  it('en segunda tira la baja y guarda el ancho (los tres niveles)', () => {
    const c = (numero: number, palo: Carta['palo']) => ({ numero, palo }) as Carta;
    for (const dif of NIVELES) {
      for (let i = 0; i < 12; i++) {
        // La IA es mano: gana la primera con el 3 y le cantó truco al rival, que quiso.
        const p = escenario([c(4, 'basto'), c(5, 'espada'), c(6, 'oro')], [c(3, 'oro'), c(1, 'espada'), c(4, 'copa')], [
          [IA, { tipo: 'jugarCarta', carta: c(3, 'oro') }],
          [0, { tipo: 'jugarCarta', carta: c(4, 'basto') }],
          [IA, TRUCO],
          [0, QUIERO],
        ], { repartidor: 0 });
        const accion = new JugadorIA({ dificultad: dif, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1)).decidir(vistaDelJugador(p, IA));
        if (accion.tipo !== 'jugarCarta') continue; // puede cantar retruco antes, y está bien
        expect(accion.carta, `${dif}, caso ${i}`).toEqual(c(4, 'copa'));
      }
    }
  });
});

describe('con su última carta a la vista', () => {
  it('jugó un 4 en la última ronda y le cantan retruco: nunca sube a vale cuatro (los tres niveles)', () => {
    const c = (numero: number, palo: Carta['palo']) => ({ numero, palo }) as Carta;
    for (const dif of NIVELES) {
      for (let i = 0; i < 20; i++) {
        // La IA es mano. Primera la gana el rival; en segunda la IA canta truco (quieren) y la gana;
        // en tercera la IA juega el 4 y el rival le canta retruco.
        const p = escenario([c(6, 'espada'), c(2, 'basto'), c(7, 'copa')], [c(5, 'copa'), c(3, 'oro'), c(4, 'basto')], [
          [IA, { tipo: 'jugarCarta', carta: c(5, 'copa') }],
          [0, { tipo: 'jugarCarta', carta: c(6, 'espada') }],
          [0, { tipo: 'jugarCarta', carta: c(2, 'basto') }],
          [IA, TRUCO],
          [0, QUIERO],
          [IA, { tipo: 'jugarCarta', carta: c(3, 'oro') }],
          [IA, { tipo: 'jugarCarta', carta: c(4, 'basto') }],
          [0, TRUCO],
        ], { repartidor: 0 });
        const accion = new JugadorIA({ dificultad: dif, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1)).decidir(vistaDelJugador(p, IA));
        expect(accion.tipo, `${dif}, caso ${i}`).not.toBe('cantarTruco');
      }
    }
  });
});

describe('con la mano ganada en la ronda que define', () => {
  it('el rival juega primero en tercera y el 7 de oro lo mata: canta siempre, aunque tenga el chico asegurado', () => {
    const c = (numero: number, palo: Carta['palo']) => ({ numero, palo }) as Carta;
    for (const puntos of [[10, 29], [10, 27], [28, 10]] as [number, number][]) {
      for (const dif of NIVELES) {
        for (let i = 0; i < 15; i++) {
          // La IA es mano: gana primera (12 a 11), pierde segunda (5 a 6); en tercera el rival tira un 5.
          const p = escenario([c(11, 'espada'), c(6, 'espada'), c(5, 'oro')], [c(12, 'copa'), c(5, 'basto'), c(7, 'oro')], [
            [IA, { tipo: 'jugarCarta', carta: c(12, 'copa') }],
            [0, { tipo: 'jugarCarta', carta: c(11, 'espada') }],
            [IA, { tipo: 'jugarCarta', carta: c(5, 'basto') }],
            [0, { tipo: 'jugarCarta', carta: c(6, 'espada') }],
            [0, { tipo: 'jugarCarta', carta: c(5, 'oro') }],
          ], { repartidor: 0, puntos });
          const accion = new JugadorIA({ dificultad: dif, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1)).decidir(vistaDelJugador(p, IA));
          expect(accion.tipo, `${puntos.join('-')}, ${dif}, caso ${i}`).toBe('cantarTruco');
        }
      }
    }
  });
});

describe('con la mano perdida', () => {
  it('en tercera el rival tira una carta que no puede matar: no juega la suya (se va al mazo o miente), así no la muestra', () => {
    const c = (numero: number, palo: Carta['palo']) => ({ numero, palo }) as Carta;
    for (const dif of NIVELES) {
      let mazos = 0;
      for (let i = 0; i < 15; i++) {
        // La IA es mano: gana primera (12 a 11), pierde segunda (5 a 6); en tercera el rival tira un 3
        // y a la IA le queda un 4.
        const p = escenario([c(11, 'espada'), c(6, 'espada'), c(3, 'espada')], [c(12, 'copa'), c(5, 'basto'), c(4, 'copa')], [
          [IA, { tipo: 'jugarCarta', carta: c(12, 'copa') }],
          [0, { tipo: 'jugarCarta', carta: c(11, 'espada') }],
          [IA, { tipo: 'jugarCarta', carta: c(5, 'basto') }],
          [0, { tipo: 'jugarCarta', carta: c(6, 'espada') }],
          [0, { tipo: 'jugarCarta', carta: c(3, 'espada') }],
        ], { repartidor: 0 });
        const accion = new JugadorIA({ dificultad: dif, personalidad: PERS[i % PERS.length]! }, rngDesdeNumero(i + 1)).decidir(vistaDelJugador(p, IA));
        expect(accion.tipo, `${dif}, caso ${i}`).not.toBe('jugarCarta');
        if (accion.tipo === 'irseAlMazo') mazos++;
      }
      // El Dominguero, con la primera ganada, casi siempre miente con el truco: es su forma de jugar.
      if (dif !== 'dominguero') expect(mazos, dif).toBeGreaterThan(0);
    }
  });
});
