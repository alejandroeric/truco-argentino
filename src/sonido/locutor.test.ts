import { describe, expect, it } from 'vitest';
import { aplicarAccion, c, crearPartidoConCartas, type Accion, type Jugador, type Partido } from '../motor';
import { cantoDeAccion, contextoVerso, dichoDeAccion, esTiraBrava, ganaDiciendo, Locutor, momentosDe } from './locutor';
import { versosPara } from './guion';

function hacer(p: Partido, j: Jugador, a: Accion): Partido {
  const r = aplicarAccion(p, j, a);
  if (!r.ok) throw new Error(r.error);
  return r.partido;
}
const base = (puntos: [number, number] = [0, 0]): Partido =>
  crearPartidoConCartas({ cartas: [[c(4, 'copa'), c(1, 'espada'), c(7, 'copa')], [c(5, 'oro'), c(6, 'basto'), c(3, 'copa')]], repartidor: 1, puntos });

/** Un azar fijo: siempre devuelve el mismo número. */
const fijo = (x: number) => () => x;

describe('locutor: qué se dice en la mesa', () => {
  it('cada canto tiene su grabación: truco, retruco, números, con flor', () => {
    const p = base();
    expect(cantoDeAccion(p, { tipo: 'cantarTruco' })).toBe('truco');
    const conTruco = hacer(p, 0, { tipo: 'cantarTruco' });
    expect(cantoDeAccion(conTruco, { tipo: 'cantarTruco' })).toBe('retruco');
    expect(cantoDeAccion(p, { tipo: 'cantarEnvidoYTruco', canto: 'faltaEnvido' })).toBe('faltaEnvidoYTruco');
    expect(dichoDeAccion(p, 0, { tipo: 'declararEnvido', puntos: 27 }, '27')?.archivo).toBe('numero-27');
    expect(cantoDeAccion(p, { tipo: 'jugarCarta', carta: c(4, 'copa') })).toBeNull();
  });

  it('si no le quieren el truco, el que cantó tiene el momento "no le quieren" antes que "gana la mano"', () => {
    const antes = hacer(base(), 0, { tipo: 'cantarTruco' });
    const despues = hacer(antes, 1, { tipo: 'noQuiero' });
    expect(momentosDe(antes, despues, 1, { tipo: 'noQuiero' }, 0)).toEqual(['noLeQuieren', 'ganaMano']);
    expect(momentosDe(antes, despues, 1, { tipo: 'noQuiero' }, 1)).toEqual(['pierdeMano']);
  });

  it('al quedar a 3 o menos del chico aparece "está por ganar" (y para el otro, "está por perder")', () => {
    const antes = hacer(base([26, 10]), 0, { tipo: 'cantarTruco' });
    const despues = hacer(antes, 1, { tipo: 'noQuiero' });
    expect(momentosDe(antes, despues, 1, { tipo: 'noQuiero' }, 0)).toContain('porGanar');
    expect(momentosDe(antes, despues, 1, { tipo: 'noQuiero' }, 1)).toContain('porPerder');
  });

  it('ritmo: después de hablar descansa 2 jugadas y las ganas crecen con el silencio', () => {
    const loc = new Locutor(fijo(0)); // con azar 0 habla apenas tiene ganas
    expect(loc.ganasDeHablar()).toBeCloseTo(0.2);
    const a = loc.frase('tanguero', ['ganaMano'], 1);
    expect(a).not.toBeNull();
    loc.registrarJugada(true);
    expect(loc.frase('tanguero', ['ganaMano'], 1)).toBeNull(); // descansa
    loc.registrarJugada(false);
    expect(loc.frase('tanguero', ['ganaMano'], 1)).toBeNull(); // sigue descansando
    loc.registrarJugada(false);
    const b = loc.frase('tanguero', ['ganaMano'], 1);
    expect(b).not.toBeNull();
    expect(b!.archivo).not.toBe(a!.archivo); // no repite en el partido
    loc.registrarJugada(true);
    for (let i = 0; i < 3; i++) loc.registrarJugada(false);
    // Ya dijo las dos de ese momento: vuelve a usarlas, pero nunca repite la última seguida.
    const c = loc.frase('tanguero', ['ganaMano'], 1);
    expect(c).not.toBeNull();
    expect(c!.archivo).not.toBe(b!.archivo);
    const ganas = new Locutor(fijo(0));
    for (let i = 0; i < 10; i++) ganas.registrarJugada(false);
    expect(ganas.ganasDeHablar()).toBeCloseTo(0.75); // tope
  });

  it('mientras descansa tampoco canta con verso', () => {
    const p = base();
    const loc = new Locutor(fijo(0));
    loc.registrarJugada(true);
    expect(loc.versoDeLaIA(p, 0, { tipo: 'cantarTruco' }, false)).toBeNull();
  });

  it('el verso de la IA no depende de sus cartas: con la misma jugada y el mismo azar, mismo verso', () => {
    const conAncho = crearPartidoConCartas({ cartas: [[c(4, 'copa'), c(5, 'copa'), c(6, 'oro')], [c(1, 'espada'), c(7, 'espada'), c(3, 'oro')]], repartidor: 0 });
    const conNada = crearPartidoConCartas({ cartas: [[c(4, 'copa'), c(5, 'copa'), c(6, 'oro')], [c(4, 'oro'), c(5, 'basto'), c(6, 'copa')]], repartidor: 0 });
    const truco: Accion = { tipo: 'cantarTruco' };
    const v1 = new Locutor(fijo(0.1)).versoDeLaIA(conAncho, 1, truco, false);
    const v2 = new Locutor(fijo(0.1)).versoDeLaIA(conNada, 1, truco, false);
    expect(v1).not.toBeNull();
    expect(v1).toEqual(v2);
  });

  it('a vos te ofrece los versos del canto que vas a hacer, en femenino si escucha una mujer', () => {
    const loc = new Locutor(fijo(0.5));
    const p = hacer(base(), 0, { tipo: 'cantarTruco' });
    const versos = loc.versosDisponibles(p, 1, { tipo: 'cantarTruco' }, true);
    expect(versos.map((v) => v.id)).toContain('primero'); // responde a un truco
    expect(versos.find((v) => v.id === 'primero')?.texto).toContain('hermana');
    loc.marcarVerso('primero');
    expect(loc.versosDisponibles(p, 1, { tipo: 'cantarTruco' }, true).map((v) => v.id)).not.toContain('primero');
  });

  it('remates: abrir la ronda con un ancho o un siete bravo; "el patrón de la mesa" solo con el ancho de espada', () => {
    const p = base(); // 0 tiene el 1 de espada y es mano
    const ancho: Accion = { tipo: 'jugarCarta', carta: c(1, 'espada') };
    const cuatro: Accion = { tipo: 'jugarCarta', carta: c(4, 'copa') };
    expect(esTiraBrava(p, 0, ancho)).toBe(true);
    expect(esTiraBrava(p, 0, cuatro)).toBe(false);
    const conAncho = versosPara('tiraBrava', contextoVerso(p, 0, false, ancho)).map((v) => v.id);
    expect(conAncho).toContain('patron');
    const conSiete = versosPara('tiraBrava', contextoVerso(p, 0, false, { tipo: 'jugarCarta', carta: c(7, 'copa') })).map((v) => v.id);
    expect(conSiete).not.toContain('patron');
    expect(conSiete).toContain('mata');
  });

  it('el verso del pino es solo para subir un envido del otro; el del tero, para responder un truco', () => {
    const p = base();
    const sinCanto = versosPara('envido', contextoVerso(p, 0, false)).map((v) => v.id);
    expect(sinCanto).not.toContain('pino');
    expect(sinCanto).not.toContain('tero');
    const conEnvido = hacer(p, 0, { tipo: 'cantarEnvido', canto: 'envido' });
    expect(versosPara('envido', contextoVerso(conEnvido, 1, false)).map((v) => v.id)).toContain('pino');
    const conTruco = hacer(p, 0, { tipo: 'cantarTruco' });
    expect(versosPara('envido', contextoVerso(conTruco, 1, false)).map((v) => v.id)).toContain('tero');
  });

  it('a vos también te ofrece remates: con una carta brava al abrir la ronda, y "¡Tomá!" si la carta gana la ronda', () => {
    const loc = new Locutor(fijo(0.5));
    const p = base(); // 0 es mano y tiene el 1 de espada
    const ancho: Accion = { tipo: 'jugarCarta', carta: c(1, 'espada') };
    expect(loc.versosDisponibles(p, 0, ancho, false).map((v) => v.id)).toEqual(expect.arrayContaining(['mata', 'suenos', 'patron']));
    expect(loc.versosDisponibles(p, 0, { tipo: 'jugarCarta', carta: c(4, 'copa') }, false)).toEqual([]);
    // Primera la gana el rival; abre la segunda con un 6 de basto y vos lo matás con el ancho:
    // "¡Tomá!". Con un siete común, nada.
    let conCarta = hacer(hacer(p, 0, { tipo: 'jugarCarta', carta: c(4, 'copa') }), 1, { tipo: 'jugarCarta', carta: c(5, 'oro') });
    conCarta = hacer(conCarta, 1, { tipo: 'jugarCarta', carta: c(6, 'basto') });
    expect(loc.versosDisponibles(conCarta, 0, ancho, false).map((v) => v.id)).toEqual(['toma']);
    expect(loc.versosDisponibles(conCarta, 0, { tipo: 'jugarCarta', carta: c(7, 'copa') }, false)).toEqual([]);
  });

  it('"¡por atrevido!" solo cuando el número le gana al que ya dijo el otro', () => {
    let p = hacer(base(), 0, { tipo: 'cantarEnvido', canto: 'envido' });
    p = hacer(p, 1, { tipo: 'quiero' });
    expect(ganaDiciendo(p, 0, { tipo: 'declararEnvido', puntos: 27 })).toBe(false); // nadie dijo nada todavía
    p = hacer(p, 0, { tipo: 'declararEnvido', puntos: 27 });
    expect(ganaDiciendo(p, 1, { tipo: 'declararEnvido', puntos: 28 })).toBe(true);
    expect(ganaDiciendo(p, 1, { tipo: 'sonBuenas' })).toBe(false);
  });
});
