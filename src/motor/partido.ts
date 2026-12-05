// Estado de la partida y sus reglas de avance. Todo es puro: una acción recibe la partida y
// devuelve una partida nueva, sin tocar la anterior. Ver REGLAS.md.
import {
  NUMEROS_DE_ENVIDO,
  cartasQueJustifican,
  comparar,
  crearMazo,
  mismaCarta,
  puntosDeFlor,
  tieneFlor,
  valoresMostrables,
  type Carta,
} from './cartas';
import { mezclar, type EstadoRng } from './mezcla';
import {
  ganadorPorRondas,
  puntosEnvidoNoQuerido,
  puntosEnvidoQuerido,
  siguientesCantosEnvido,
  valorContraflorAlResto,
  valorFalta,
  valorTruco,
} from './reglas';
import {
  chicosParaGanar,
  JUGADORES,
  otro,
  type Accion,
  type Config,
  type EstadoEnvido,
  type EstadoFlor,
  type EstadoTruco,
  type Fase,
  type Jugador,
  type Mano,
  type MotivoFin,
  type Partido,
  type Sancion,
} from './tipos';

// ---------------------------------------------------------------------------
// Creación
// ---------------------------------------------------------------------------

function envidoInicial(): EstadoEnvido {
  return {
    estado: 'sinCantar',
    cantos: [],
    ultimoCantor: null,
    querido: false,
    declaraciones: [null, null],
    ganador: null,
    puntos: 0,
    porMazo: false,
  };
}

function florInicial(): EstadoFlor {
  return { estado: 'sinCantar', nivel: 'flor', cantor: null, ultimoCantor: null, querida: false, ganador: null, puntos: 0 };
}

function trucoInicial(): EstadoTruco {
  return { nivel: 0, quieroDe: null, pendiente: null, enEspera: null };
}

function crearMano(numero: number, repartidor: Jugador, cartas: [Carta[], Carta[]]): Mano {
  const jugadorMano = otro(repartidor);
  return {
    numero,
    jugadorMano,
    cartasIniciales: [[...cartas[0]], [...cartas[1]]],
    enMano: [[...cartas[0]], [...cartas[1]]],
    rondas: [{ empieza: jugadorMano, cartas: [null, null], resultado: null }],
    turno: jugadorMano,
    envido: envidoInicial(),
    flor: florInicial(),
    truco: trucoInicial(),
    mostradas: [[], []],
    mostroVoluntariamente: [false, false],
    historial: [],
    resumen: null,
  };
}

/** Reparte de a una carta, de arriba, empezando por el mano (3.3, 6.2.4). */
function repartirCartas(rng: EstadoRng, repartidor: Jugador): [[Carta[], Carta[]], EstadoRng] {
  const [mazo, siguiente] = mezclar(crearMazo(), rng);
  const cartas: [Carta[], Carta[]] = [[], []];
  const jugadorMano = otro(repartidor);
  for (let i = 0; i < 6; i++) {
    const receptor = i % 2 === 0 ? jugadorMano : repartidor;
    cartas[receptor].push(mazo[i]!);
  }
  return [cartas, siguiente];
}

/** Cada uno saca una carta al azar; reparte la más alta. Si empatan, sacan de nuevo (3.1). */
function sortearRepartidor(rng: EstadoRng): [Jugador, EstadoRng] {
  let e = rng;
  for (;;) {
    const [mazo, siguiente] = mezclar(crearMazo(), e);
    e = siguiente;
    const resultado = comparar(mazo[0]!, mazo[1]!);
    if (resultado !== 0) return [resultado > 0 ? 0 : 1, e];
  }
}

export function crearPartido(config: Config, rng: EstadoRng): Partido {
  const [repartidor, e1] = sortearRepartidor(rng);
  const [cartas, e2] = repartirCartas(e1, repartidor);
  return {
    config,
    rng: e2,
    puntos: [0, 0],
    chicos: [0, 0],
    repartidor,
    manoActual: crearMano(1, repartidor, cartas),
    ganador: null,
  };
}

/** Partida con cartas elegidas a mano, para tests y escenarios de la IA. */
export function crearPartidoConCartas(opciones: {
  cartas: [Carta[], Carta[]];
  repartidor?: Jugador;
  config?: Partial<Config>;
  puntos?: [number, number];
  chicos?: [number, number];
  rng?: EstadoRng;
}): Partido {
  const repartidor = opciones.repartidor ?? 1;
  return {
    config: { puntosPorChico: 30, conFlor: false, ...opciones.config },
    rng: opciones.rng ?? [1, 2, 3, 4],
    puntos: opciones.puntos ?? [0, 0],
    chicos: opciones.chicos ?? [0, 0],
    repartidor,
    manoActual: crearMano(1, repartidor, opciones.cartas),
    ganador: null,
  };
}

// ---------------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------------

const pie = (m: Mano): Jugador => otro(m.jugadorMano);

function jugoPrimeraCarta(m: Mano, j: Jugador): boolean {
  return m.rondas[0]!.cartas[j] !== null;
}

/** El período del envido sigue abierto (REGLAS 4.1). */
function periodoEnvidoAbierto(m: Mano): boolean {
  return (
    !jugoPrimeraCarta(m, pie(m)) &&
    m.truco.nivel === 0 &&
    m.envido.estado === 'sinCantar' &&
    m.flor.estado === 'sinCantar'
  );
}

function puedeIniciarEnvido(m: Mano, j: Jugador): boolean {
  return periodoEnvidoAbierto(m) && !jugoPrimeraCarta(m, j);
}

function puedeCantarFlor(p: Partido, j: Jugador): boolean {
  const m = p.manoActual;
  return (
    p.config.conFlor &&
    tieneFlor(m.cartasIniciales[j]) &&
    m.flor.estado === 'sinCantar' &&
    !jugoPrimeraCarta(m, j) &&
    !jugoPrimeraCarta(m, pie(m)) &&
    m.truco.nivel === 0 &&
    (m.envido.estado === 'sinCantar' || m.envido.estado === 'pendiente')
  );
}

function puedeCantarTruco(m: Mano, j: Jugador): boolean {
  const t = m.truco;
  return t.pendiente === null && t.enEspera === null && t.nivel < 3 && (t.nivel === 0 || t.quieroDe === j);
}

export function fase(p: Partido): Fase {
  if (p.ganador !== null) return 'partidoTerminado';
  const m = p.manoActual;
  if (m.resumen) return 'manoTerminada';
  if (m.flor.estado === 'pendiente') return 'respondiendoFlor';
  if (m.envido.estado === 'pendiente') return 'respondiendoEnvido';
  if (m.envido.estado === 'declarando') return 'declarandoEnvido';
  if (m.truco.pendiente) return 'respondiendoTruco';
  return 'jugando';
}

/** Quién tiene que actuar ahora. null si la mano terminó (cualquiera puede repartir) o el partido. */
export function quienActua(p: Partido): Jugador | null {
  const m = p.manoActual;
  switch (fase(p)) {
    case 'jugando':
      return m.turno;
    case 'respondiendoFlor':
      return otro(m.flor.ultimoCantor!);
    case 'respondiendoEnvido':
      return otro(m.envido.ultimoCantor!);
    case 'declarandoEnvido':
      return m.envido.declaraciones[m.jugadorMano] === null ? m.jugadorMano : pie(m);
    case 'respondiendoTruco':
      return otro(m.truco.pendiente!.cantor);
    default:
      return null;
  }
}

/** Todas las acciones que el jugador j puede hacer ahora. Es la única fuente de verdad. */
export function accionesLegales(p: Partido, j: Jugador): Accion[] {
  const f = fase(p);
  const m = p.manoActual;
  if (f === 'partidoTerminado') return [];
  if (f === 'manoTerminada') {
    const acciones: Accion[] = [{ tipo: 'repartir' }];
    // Mostrar para boquear: solo si la mano no cerró un chico (REGLAS 4.7).
    if (!m.mostroVoluntariamente[j] && m.resumen?.chicoGanadoPor === null) acciones.push({ tipo: 'mostrarCartas' });
    return acciones;
  }
  if (quienActua(p) !== j) return [];

  const acciones: Accion[] = [];
  const envidoPrimero = (): void => {
    if (puedeIniciarEnvido(m, j)) {
      for (const canto of siguientesCantosEnvido([])) acciones.push({ tipo: 'cantarEnvido', canto });
    }
  };

  switch (f) {
    case 'jugando':
      for (const carta of m.enMano[j]) acciones.push({ tipo: 'jugarCarta', carta });
      envidoPrimero();
      if (puedeCantarFlor(p, j)) acciones.push({ tipo: 'cantarFlor' });
      if (puedeCantarTruco(m, j)) acciones.push({ tipo: 'cantarTruco' });
      // "Envido y truco" de una vez (REGLAS 4.8).
      if (puedeIniciarEnvido(m, j) && puedeCantarTruco(m, j)) {
        for (const canto of siguientesCantosEnvido([])) acciones.push({ tipo: 'cantarEnvidoYTruco', canto });
      }
      acciones.push({ tipo: 'irseAlMazo' });
      break;

    case 'respondiendoTruco':
      acciones.push({ tipo: 'quiero' }, { tipo: 'noQuiero' });
      if (m.truco.pendiente!.nivel < 3) acciones.push({ tipo: 'cantarTruco' });
      envidoPrimero(); // "el envido está primero" (4.6.11)
      if (puedeCantarFlor(p, j)) acciones.push({ tipo: 'cantarFlor' });
      acciones.push({ tipo: 'irseAlMazo' });
      break;

    case 'respondiendoEnvido':
      acciones.push({ tipo: 'quiero' }, { tipo: 'noQuiero' });
      for (const canto of siguientesCantosEnvido(m.envido.cantos)) acciones.push({ tipo: 'cantarEnvido', canto });
      if (puedeCantarTruco(m, j)) acciones.push({ tipo: 'cantarTruco' }); // equivale a no querer el envido (4.2.3)
      if (puedeCantarFlor(p, j)) acciones.push({ tipo: 'cantarFlor' });
      acciones.push({ tipo: 'irseAlMazo' });
      break;

    case 'declarandoEnvido': {
      const primera = m.envido.declaraciones[m.jugadorMano];
      if (primera === null) {
        for (const puntos of NUMEROS_DE_ENVIDO) acciones.push({ tipo: 'declararEnvido', puntos });
      } else {
        const aSuperar = primera.tipo === 'puntos' ? primera.puntos : -1;
        for (const puntos of NUMEROS_DE_ENVIDO) {
          if (puntos > aSuperar) acciones.push({ tipo: 'declararEnvido', puntos });
        }
        acciones.push({ tipo: 'sonBuenas' });
      }
      break;
    }

    case 'respondiendoFlor':
      if (m.flor.nivel === 'flor') {
        acciones.push({ tipo: 'noQuiero' }, { tipo: 'contraflor' }, { tipo: 'contraflorAlResto' });
      } else if (m.flor.nivel === 'contraflor') {
        acciones.push({ tipo: 'quiero' }, { tipo: 'noQuiero' }, { tipo: 'contraflorAlResto' });
      } else {
        acciones.push({ tipo: 'quiero' }, { tipo: 'noQuiero' });
      }
      break;
  }
  return acciones;
}

export function mismaAccion(a: Accion, b: Accion): boolean {
  if (a.tipo !== b.tipo) return false;
  if (a.tipo === 'jugarCarta' && b.tipo === 'jugarCarta') return mismaCarta(a.carta, b.carta);
  if (a.tipo === 'cantarEnvido' && b.tipo === 'cantarEnvido') return a.canto === b.canto;
  if (a.tipo === 'cantarEnvidoYTruco' && b.tipo === 'cantarEnvidoYTruco') return a.canto === b.canto;
  if (a.tipo === 'declararEnvido' && b.tipo === 'declararEnvido') return a.puntos === b.puntos;
  return true;
}

// ---------------------------------------------------------------------------
// Aplicar acciones
// ---------------------------------------------------------------------------

export type Resultado = { ok: true; partido: Partido } | { ok: false; error: string };

export function aplicarAccion(p: Partido, j: Jugador, accion: Accion): Resultado {
  const legal = accionesLegales(p, j).some((a) => mismaAccion(a, accion));
  if (!legal) return { ok: false, error: `Acción no permitida para el jugador ${j}: ${accion.tipo}` };
  const nuevo = structuredClone(p);
  ejecutar(nuevo, j, accion);
  return { ok: true, partido: nuevo };
}

function resolverEnvidoNoQuerido(m: Mano): void {
  m.envido.estado = 'resuelto';
  m.envido.querido = false;
  m.envido.ganador = m.envido.ultimoCantor;
  m.envido.puntos = puntosEnvidoNoQuerido(m.envido.cantos);
}

function ejecutar(p: Partido, j: Jugador, accion: Accion): void {
  ejecutarAccion(p, j, accion);
  cerrarSiElEnvidoDefineElChico(p);
  activarTrucoEnEspera(p.manoActual);
}

/**
 * Si con el envido o la flor ya resueltos alguien llega al puntaje del chico, la mano termina ahí:
 * el envido se anota antes que el truco y define el chico igual (REGLAS 2.3), así que no tiene
 * sentido seguir jugando el truco.
 */
function cerrarSiElEnvidoDefineElChico(p: Partido): void {
  const m = p.manoActual;
  if (m.resumen || p.ganador !== null) return;
  const parte: [number, number] = [0, 0];
  if (m.envido.estado === 'resuelto' && m.envido.ganador !== null) parte[m.envido.ganador] += m.envido.puntos;
  if (m.flor.estado === 'resuelta' && m.flor.ganador !== null) parte[m.flor.ganador] += m.flor.puntos;
  const sancion = detectarSancion(m);
  if (sancion) {
    parte[otro(sancion.jugador)] += parte[sancion.jugador];
    parte[sancion.jugador] = 0;
  }
  const objetivo = p.config.puntosPorChico;
  const llega = JUGADORES.find((k) => p.puntos[k] + parte[k] >= objetivo);
  if (llega === undefined) return;
  m.truco.pendiente = null;
  m.truco.enEspera = null;
  terminarMano(p, 'envidoDefineChico', llega, 0);
}

/** El truco cantado junto con el envido pasa a estar pendiente cuando el envido se cierra (4.8). */
function activarTrucoEnEspera(m: Mano): void {
  const cantor = m.truco.enEspera;
  if (cantor === null || m.resumen) return;
  if (m.envido.estado === 'pendiente' || m.envido.estado === 'declarando') return;
  m.truco.pendiente = { nivel: 1, cantor };
  m.truco.enEspera = null;
}

function ejecutarAccion(p: Partido, j: Jugador, accion: Accion): void {
  const m = p.manoActual;
  const objetivo = p.config.puntosPorChico;
  if (accion.tipo !== 'repartir') m.historial.push({ jugador: j, accion });

  switch (accion.tipo) {
    case 'jugarCarta': {
      m.enMano[j] = m.enMano[j].filter((x) => !mismaCarta(x, accion.carta));
      const ronda = m.rondas[m.rondas.length - 1]!;
      ronda.cartas[j] = accion.carta;
      const rival = ronda.cartas[otro(j)];
      if (rival === null) {
        m.turno = otro(j);
        return;
      }
      const r = comparar(ronda.cartas[0]!, ronda.cartas[1]!);
      ronda.resultado = r > 0 ? 0 : r < 0 ? 1 : 'parda';
      const ganador = ganadorPorRondas(m.rondas, m.jugadorMano);
      if (ganador !== null) {
        terminarMano(p, 'rondas', ganador, valorTruco(m.truco.nivel));
        return;
      }
      const empieza = ronda.resultado === 'parda' ? m.jugadorMano : ronda.resultado;
      m.rondas.push({ empieza, cartas: [null, null], resultado: null });
      m.turno = empieza;
      return;
    }

    case 'cantarEnvido':
      if (m.envido.estado === 'sinCantar') {
        m.envido.cantos = [accion.canto];
        m.envido.estado = 'pendiente';
      } else {
        m.envido.cantos.push(accion.canto);
      }
      m.envido.ultimoCantor = j;
      return;

    case 'cantarEnvidoYTruco':
      m.envido.cantos = [accion.canto];
      m.envido.estado = 'pendiente';
      m.envido.ultimoCantor = j;
      m.truco.enEspera = j;
      return;

    case 'cantarTruco':
      if (m.envido.estado === 'pendiente') resolverEnvidoNoQuerido(m); // 4.2.3
      if (m.truco.pendiente) {
        // quiero y subo
        const aceptado = m.truco.pendiente.nivel;
        m.truco.nivel = aceptado;
        m.truco.quieroDe = j;
        m.truco.pendiente = { nivel: (aceptado + 1) as 2 | 3, cantor: j };
      } else {
        m.truco.pendiente = { nivel: (m.truco.nivel + 1) as 1 | 2 | 3, cantor: j };
      }
      return;

    case 'cantarFlor':
      if (m.envido.estado === 'sinCantar' || m.envido.estado === 'pendiente') m.envido.estado = 'anulado';
      m.flor.cantor = j;
      m.flor.ultimoCantor = j;
      m.flor.nivel = 'flor';
      if (!tieneFlor(m.cartasIniciales[otro(j)])) {
        m.flor.estado = 'resuelta';
        m.flor.ganador = j;
        m.flor.puntos = 3;
      } else {
        m.flor.estado = 'pendiente';
      }
      return;

    case 'contraflor':
    case 'contraflorAlResto':
      m.flor.nivel = accion.tipo;
      m.flor.ultimoCantor = j;
      return;

    case 'quiero':
      if (m.flor.estado === 'pendiente') {
        const f0 = puntosDeFlor(m.cartasIniciales[0]);
        const f1 = puntosDeFlor(m.cartasIniciales[1]);
        const ganador: Jugador = f0 > f1 ? 0 : f1 > f0 ? 1 : m.jugadorMano;
        m.flor.estado = 'resuelta';
        m.flor.querida = true;
        m.flor.ganador = ganador;
        m.flor.puntos =
          m.flor.nivel === 'contraflor' ? 6 : valorContraflorAlResto(p.puntos, objetivo, ganador);
      } else if (m.envido.estado === 'pendiente') {
        m.envido.estado = 'declarando';
        m.envido.querido = true;
      } else if (m.truco.pendiente) {
        m.truco.nivel = m.truco.pendiente.nivel;
        m.truco.quieroDe = j;
        m.truco.pendiente = null;
      }
      return;

    case 'noQuiero':
      if (m.flor.estado === 'pendiente') {
        // "con flor me achico" (REGLAS 5.3)
        m.flor.estado = 'resuelta';
        m.flor.ganador = m.flor.ultimoCantor;
        m.flor.puntos = m.flor.nivel === 'contraflorAlResto' ? 6 : 4;
      } else if (m.envido.estado === 'pendiente') {
        resolverEnvidoNoQuerido(m);
      } else if (m.truco.pendiente) {
        const { nivel, cantor } = m.truco.pendiente;
        terminarMano(p, 'noQuieroTruco', cantor, valorTruco((nivel - 1) as 0 | 1 | 2));
      }
      return;

    case 'declararEnvido':
    case 'sonBuenas': {
      m.envido.declaraciones[j] =
        accion.tipo === 'sonBuenas' ? { tipo: 'sonBuenas' } : { tipo: 'puntos', puntos: accion.puntos };
      const delMano = m.envido.declaraciones[m.jugadorMano];
      const delPie = m.envido.declaraciones[pie(m)];
      if (delMano === null || delPie === null) return;
      const primero = delMano.tipo === 'puntos' ? delMano.puntos : -1;
      const ganador: Jugador = delPie.tipo === 'puntos' && delPie.puntos > primero ? pie(m) : m.jugadorMano;
      m.envido.estado = 'resuelto';
      m.envido.ganador = ganador;
      m.envido.puntos = puntosEnvidoQuerido(m.envido.cantos, valorFalta(p.puntos, objetivo, ganador));
      return;
    }

    case 'irseAlMazo': {
      const rival = otro(j);
      if (m.envido.estado === 'pendiente') {
        resolverEnvidoNoQuerido(m);
      } else if (periodoEnvidoAbierto(m)) {
        // 8.4: con el envido sin jugar, el rival suma 1 de envido y 1 de truco
        m.envido.estado = 'resuelto';
        m.envido.ganador = rival;
        m.envido.puntos = 1;
        m.envido.porMazo = true;
      }
      const t = m.truco;
      const puntosTruco = t.pendiente ? valorTruco((t.pendiente.nivel - 1) as 0 | 1 | 2) : valorTruco(t.nivel);
      terminarMano(p, 'mazo', rival, puntosTruco);
      return;
    }

    case 'mostrarCartas':
      mostrarCartas(p, j);
      return;

    case 'repartir': {
      const cerroChico = m.resumen?.chicoGanadoPor !== null;
      if (cerroChico) p.puntos = [0, 0];
      p.repartidor = otro(p.repartidor);
      const [cartas, rng] = repartirCartas(p.rng, p.repartidor);
      p.rng = rng;
      p.manoActual = crearMano(m.numero + 1, p.repartidor, cartas);
      return;
    }
  }
}

// ---------------------------------------------------------------------------
// Fin de mano y anotación
// ---------------------------------------------------------------------------

/** Sanciones por mentir en el envido (REGLAS 4.6). Si las dos aplican, vale la del ganador. */
function detectarSancion(m: Mano): Sancion | null {
  const env = m.envido;
  if (!env.querido || env.estado !== 'resuelto' || env.ganador === null) return null;
  const g = env.ganador;
  const dg = env.declaraciones[g];
  if (dg?.tipo === 'puntos' && !valoresMostrables(m.cartasIniciales[g]).has(dg.puntos)) {
    return { jugador: g, motivo: 'ganadorNoJustifica', declarado: dg.puntos };
  }
  const l = otro(g);
  const dl = env.declaraciones[l];
  const todasALaVista = m.enMano[l].length === 0;
  if (dl?.tipo === 'puntos' && todasALaVista && !valoresMostrables(m.cartasIniciales[l]).has(dl.puntos)) {
    return { jugador: l, motivo: 'perdedorMintio', declarado: dl.puntos };
  }
  return null;
}

function terminarMano(p: Partido, motivo: MotivoFin, ganadorTruco: Jugador, puntosTruco: number): void {
  const m = p.manoActual;
  const objetivo = p.config.puntosPorChico;

  // Puntos de cada parte, antes de sanciones.
  const parteEnvido: [number, number] = [0, 0];
  const env = m.envido;
  const envidoResumen =
    env.estado === 'resuelto' && env.ganador !== null
      ? { ganador: env.ganador, puntos: env.puntos, querido: env.querido, porMazo: env.porMazo }
      : null;
  if (envidoResumen) parteEnvido[envidoResumen.ganador] += envidoResumen.puntos;

  const fl = m.flor;
  const florResumen =
    fl.estado === 'resuelta' && fl.ganador !== null
      ? { ganador: fl.ganador, puntos: fl.puntos, nivel: fl.nivel, querida: fl.querida }
      : null;
  if (florResumen) parteEnvido[florResumen.ganador] += florResumen.puntos;

  const parteTruco: [number, number] = [0, 0];
  parteTruco[ganadorTruco] = puntosTruco;

  // Sanción: todos los puntos de la mano del sancionado pasan al rival (4.6.6, 4.6.9).
  const sancion = detectarSancion(m);
  if (sancion) {
    const s = sancion.jugador;
    const r = otro(s);
    for (const parte of [parteEnvido, parteTruco]) {
      parte[r] += parte[s];
      parte[s] = 0;
    }
  }

  // Cartas que se muestran: las del envido querido del ganador y la flor ganadora.
  if (env.querido && env.ganador !== null) {
    const d = env.declaraciones[env.ganador];
    const cartas = m.cartasIniciales[env.ganador];
    m.mostradas[env.ganador] = (d?.tipo === 'puntos' && cartasQueJustifican(cartas, d.puntos)) || [...cartas];
  }
  if (florResumen) m.mostradas[florResumen.ganador] = [...m.cartasIniciales[florResumen.ganador]];

  // Anotación: primero envido y flor, después truco (REGLAS 2.3).
  const anotados: [number, number] = [0, 0];
  let chicoGanadoPor: Jugador | null = null;
  for (const parte of [parteEnvido, parteTruco]) {
    if (chicoGanadoPor !== null) break;
    for (const k of JUGADORES) {
      const suma = Math.min(parte[k], objetivo - p.puntos[k]);
      p.puntos[k] += suma;
      anotados[k] += suma;
    }
    const llegaron = JUGADORES.filter((k) => p.puntos[k] >= objetivo);
    if (llegaron.length > 0) chicoGanadoPor = llegaron.length === 1 ? llegaron[0]! : m.jugadorMano;
  }

  if (chicoGanadoPor !== null) {
    p.chicos[chicoGanadoPor] += 1;
    if (p.chicos[chicoGanadoPor] >= chicosParaGanar(p.config)) p.ganador = chicoGanadoPor;
  }

  m.resumen = {
    motivo,
    ganadorTruco,
    puntosTruco,
    envido: envidoResumen,
    flor: florResumen,
    sancion,
    anotados,
    chicoGanadoPor,
    sancionAlMostrar: null,
  };
}

/**
 * "Mostrar cartas" al final de la mano (REGLAS 4.7). Si quien muestra perdió el envido y sus
 * cartas prueban que declaró un número falso, pierde todos sus puntos de la mano (4.6.9).
 */
function mostrarCartas(p: Partido, j: Jugador): void {
  const m = p.manoActual;
  const r = m.resumen!;
  m.mostroVoluntariamente[j] = true;
  m.mostradas[j] = [...m.cartasIniciales[j]];

  const env = m.envido;
  const declaracion = env.declaraciones[j];
  const perdioElEnvido = env.querido && env.estado === 'resuelto' && env.ganador !== null && env.ganador !== j;
  if (!perdioElEnvido || declaracion?.tipo !== 'puntos' || r.sancion !== null) return;
  if (valoresMostrables(m.cartasIniciales[j]).has(declaracion.puntos)) return;

  const rival = otro(j);
  const objetivo = p.config.puntosPorChico;
  const quitados = r.anotados[j];
  p.puntos[j] -= quitados;
  r.anotados[j] = 0;
  const suma = Math.min(quitados, objetivo - p.puntos[rival]);
  p.puntos[rival] += suma;
  r.anotados[rival] += suma;
  r.sancionAlMostrar = { jugador: j, motivo: 'perdedorMintio', declarado: declaracion.puntos };
  if (p.puntos[rival] >= objetivo) {
    r.chicoGanadoPor = rival;
    p.chicos[rival] += 1;
    if (p.chicos[rival] >= chicosParaGanar(p.config)) p.ganador = rival;
  }
}
