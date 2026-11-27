// La IA rival. Recibe SOLO la vista de su silla (nunca la partida completa) y decide.
// Combina: deducción de las cartas del rival, fuerza de su mano, valor de los puntos según
// el marcador, el perfil del rival, su propia imagen y su personalidad.
import {
  jerarquia,
  mismaAccion,
  otro,
  puntosDeEnvido,
  puntosDeFlor,
  puntosEnvidoNoQuerido,
  puntosEnvidoQuerido,
  siguienteUint32,
  valorContraflorAlResto,
  valorFalta,
  valorTruco,
  type Accion,
  type CantoEnvido,
  type Carta,
  type EstadoRng,
  type Jugador,
  type VistaJugador,
} from '../motor';
import { deducir, probEnvido, probFlor, type Creencia } from './deduccion';
import { estadoDesdeVista, esRondaDefinitoria, evaluarCartas, potencia, probGanarTruco, type EstadoRondas } from './fuerza';
import { cantoEnvido, interpretarHistorial } from './historial';
import { leDaElChico, utilidad, type Marcador } from './marcador';
import { HABILIDADES, PERSONALIDADES } from './niveles';
import { aprender, crearMemoria, estadoEmocional, POTENCIA_DE_MENTIRA } from './perfil';
import type { Dificultad, Habilidades, IdPersonalidad, MemoriaIA, Personalidad } from './tipos';

export interface ConfigIA {
  dificultad: Dificultad;
  personalidad: IdPersonalidad;
}

interface Contexto {
  v: VistaJugador;
  yo: Jugador;
  el: Jugador;
  soyMano: boolean;
  marcador: Marcador;
  cre: Creencia;
  est: EstadoRondas;
  miEnvido: number;
  /** Probabilidad de ganar el envido querido. */
  pEnvido: number;
  /** Probabilidad de ganar la mano (truco), ajustada si está picada. */
  pTruco: number;
}

interface Opcion {
  accion: Accion;
  valor: number;
  /** Es un canto o una subida (le suma la agresividad de la personalidad). */
  esCanto?: boolean;
}

const ENVIDO: Accion = { tipo: 'cantarEnvido', canto: 'envido' };
const pct = (p: number): string => `${Math.round(p * 100)}%`;
const UMBRAL_ACEPTA: Record<CantoEnvido, number> = { envido: 25, realEnvido: 27, faltaEnvido: 29 };

export class JugadorIA {
  readonly hab: Habilidades;
  readonly pers: Personalidad;
  memoria: MemoriaIA;
  private rng: EstadoRng;
  /** Explicación de la última decisión (para tests y para depurar). */
  ultimaRazon = '';

  constructor(
    readonly config: ConfigIA,
    semilla: EstadoRng,
  ) {
    this.hab = HABILIDADES[config.dificultad];
    this.pers = PERSONALIDADES[config.personalidad];
    this.memoria = crearMemoria();
    this.rng = semilla;
  }

  private azar(): number {
    const [u, siguiente] = siguienteUint32(this.rng);
    this.rng = siguiente;
    return u / 0x100000000;
  }

  // -------------------------------------------------------------------------
  // API pública
  // -------------------------------------------------------------------------

  decidir(v: VistaJugador): Accion {
    const acciones = v.acciones.filter((a) => a.tipo !== 'repartir' && a.tipo !== 'mostrarCartas');
    if (acciones.length === 0) throw new Error('La IA no tiene nada que hacer');
    if (acciones.length === 1) return acciones[0]!;
    const elegida = this.decidirSegunFase(this.contexto(v));
    // Red de seguridad: nunca devolver algo ilegal.
    if (acciones.some((a) => mismaAccion(a, elegida))) return elegida;
    this.ultimaRazon = `fallback (${elegida.tipo} no era legal)`;
    return acciones.find((a) => a.tipo !== 'irseAlMazo') ?? acciones[0]!;
  }

  /** Al terminar la mano: ¿muestra las cartas para boquear? */
  quiereMostrar(v: VistaJugador): boolean {
    if (!v.acciones.some((a) => a.tipo === 'mostrarCartas') || !v.resumen) return false;
    const r = v.resumen;
    const hechos = interpretarHistorial(v.historial);
    const gane = r.anotados[v.yo] > r.anotados[otro(v.yo)];
    const mentiYGane =
      gane &&
      r.motivo === 'noQuieroTruco' &&
      r.ganadorTruco === v.yo &&
      hechos.some((h) => h.tipo === 'cantaTruco' && h.jugador === v.yo) &&
      potencia(v.misCartasIniciales) < POTENCIA_DE_MENTIRA;
    if (!mentiYGane) return false;
    // Si perdió el envido y declaró algo que no justifica, mostrar la sancionaría: no muestra.
    const d = v.envido.declaraciones[v.yo];
    if (v.envido.ganador !== v.yo && d?.tipo === 'puntos' && d.puntos !== puntosDeEnvido(v.misCartasIniciales)) return false;
    const prob = this.hab.imagen ? this.pers.boquea * 0.6 : this.pers.boquea;
    return this.azar() < prob;
  }

  /** Aprende de la mano terminada (llamar con la vista final, antes de repartir). */
  aprender(v: VistaJugador): void {
    this.memoria = aprender(this.memoria, v, this.hab, this.pers, this.azar());
  }

  // -------------------------------------------------------------------------
  // Contexto y utilidades
  // -------------------------------------------------------------------------

  private contexto(v: VistaJugador): Contexto {
    const yo = v.yo;
    const el = otro(yo);
    const cre = deducir(v, this.memoria, this.hab, this.pers);
    const est = estadoDesdeVista(v);
    const soyMano = v.jugadorMano === yo;
    const miEnvido = puntosDeEnvido(v.misCartasIniciales);
    const pEnvido = probEnvido(cre, (e) => miEnvido > e || (miEnvido === e && soyMano));
    let pTruco = v.misCartas.length > 0 ? probGanarTruco(est, cre) : 0.5;
    if (this.memoria.picado > 0) pTruco = Math.min(1, pTruco + (this.hab.picarse === 'real' ? 0.15 : 0.08));
    return {
      v,
      yo,
      el,
      soyMano,
      marcador: { yo, puntos: v.puntos, chicos: v.chicos, objetivo: v.config.puntosPorChico },
      cre,
      est,
      miEnvido,
      pEnvido,
      pTruco,
    };
  }

  private U(ctx: Contexto, gano: number, gana: number): number {
    return utilidad(ctx.marcador, gano, gana, this.hab.marcador);
  }

  /** Elige la mejor opción con un poco de ruido y la agresividad de la personalidad. */
  private elegir(opciones: Opcion[], razon: string): Accion {
    const valores = opciones.map((o) => o.valor);
    const rango = Math.max(...valores) - Math.min(...valores) || 1e-6;
    let mejor = opciones[0]!;
    let mejorValor = -Infinity;
    for (const o of opciones) {
      let valor = o.valor + this.hab.ruido * rango * (this.azar() - 0.5);
      if (o.esCanto) valor += 0.15 * (this.pers.agresividad - 0.5) * rango;
      if (valor > mejorValor) {
        mejorValor = valor;
        mejor = o;
      }
    }
    this.ultimaRazon = `${razon}; era lo que más le convenía`;
    return mejor.accion;
  }

  private puede(v: VistaJugador, accion: Accion): boolean {
    return v.acciones.some((a) => mismaAccion(a, accion));
  }

  /**
   * Probabilidad de hacer una jugada de engaño según cuánto conviene (en "puntos"), mezclada con
   * la tendencia a mentir del momento. Siempre entre 15% y 85%: nunca 0 ni 100.
   */
  private probMixta(ctx: Contexto, ventaja: number): number {
    const unPunto = Math.abs(this.U(ctx, 1, 0) - this.U(ctx, 0, 0)) || 1e-6;
    const enPuntos = ventaja / unPunto;
    const tendencia = this.probMentira(ctx, 'truco');
    const p = 0.5 * (0.5 + 0.35 * Math.tanh(enPuntos)) + 0.5 * tendencia;
    return Math.min(0.85, Math.max(0.15, p));
  }

  /** Probabilidad de mentir ahora (REGLAS de la IA: punto 3 y 3d del prompt). */
  private probMentira(ctx: Contexto, tipo: 'truco' | 'envido'): number {
    const { v, est, el } = ctx;
    const ganePrimera = est.res[0] === 0;
    if (this.hab.mentira === 'obvia') return tipo === 'truco' && ganePrimera ? 0.9 : 0;
    let p = this.pers.mentira * (tipo === 'envido' ? 0.6 : 1);
    if (ganePrimera) p *= 1.6;
    if (ctx.soyMano) p *= 1.2;
    const abrio = v.rondas[0]?.empieza === el ? v.rondas[0].cartas[el] : null;
    if (abrio && jerarquia(abrio) <= 3) p *= this.hab.apurar ? 1.5 : 1.2; // el rival se mostró flojo
    if (this.pers.agresivaEnMalas && v.config.puntosPorChico === 30 && v.puntos[ctx.yo] <= 15) p *= 1.5;
    if (this.memoria.picado > 0) p *= 1.5;
    if (this.hab.imagen) p /= 1 + 0.6 * this.memoria.imagen.mentirasDescubiertas;
    if (this.hab.estadoEmocional) {
      const e = estadoEmocional(v, this.memoria);
      if (e === 'confiado' || e === 'caliente' || e === 'desesperado') p *= 0.75; // te quiere todo
      if (e === 'comodo') p *= 1.2; // se va al mazo para no arriesgar
    }
    const minimo = this.hab.mentira === 'sinPatron' ? 0.08 : 0.03;
    return Math.min(0.85, Math.max(minimo, p));
  }

  // -------------------------------------------------------------------------
  // Decisiones
  // -------------------------------------------------------------------------

  private decidirSegunFase(ctx: Contexto): Accion {
    if (this.hab.juegaPorReglas) return this.decidirComoPrincipiante(ctx);
    switch (ctx.v.fase) {
      case 'declarandoEnvido':
        return this.declarar(ctx);
      case 'respondiendoFlor':
        return this.responderFlor(ctx);
      case 'respondiendoEnvido':
        return this.responderEnvido(ctx);
      case 'respondiendoTruco':
        return this.envidoPrimeroOFlor(ctx) ?? this.responderTruco(ctx);
      default:
        return this.envidoPrimeroOFlor(ctx) ?? this.iniciarTruco(ctx) ?? this.jugarCarta(ctx);
    }
  }

  /** Flor (si tiene) o envido (si conviene), antes de lo demás. */
  private envidoPrimeroOFlor(ctx: Contexto): Accion | null {
    if (this.puede(ctx.v, { tipo: 'cantarFlor' }) && (this.hab.mentira === 'obvia' || this.azar() < 0.92)) {
      this.ultimaRazon = 'tiene flor';
      return { tipo: 'cantarFlor' };
    }
    return this.iniciarEnvido(ctx);
  }

  // --- Envido ---------------------------------------------------------------

  private valorQuerido(ctx: Contexto, cantos: readonly CantoEnvido[], ganador: Jugador): number {
    return puntosEnvidoQuerido(cantos, valorFalta(ctx.v.puntos, ctx.v.config.puntosPorChico, ganador));
  }

  private evEnvidoQuerido(ctx: Contexto, cantos: readonly CantoEnvido[]): number {
    const { pEnvido: p } = ctx;
    return p * this.U(ctx, this.valorQuerido(ctx, cantos, ctx.yo), 0) + (1 - p) * this.U(ctx, 0, this.valorQuerido(ctx, cantos, ctx.el));
  }

  /** Probabilidad de que el rival quiera esta secuencia de envido. */
  private pRivalQuiereEnvido(ctx: Contexto, cantos: readonly CantoEnvido[]): number {
    const ultimo = cantos[cantos.length - 1]!;
    // Si ganar el envido le da el chico, el rival quiere con menos.
    const leSirve = leDaElChico(ctx.marcador, this.valorQuerido(ctx, cantos, ctx.el));
    const umbral = UMBRAL_ACEPTA[ultimo] - (leSirve ? 5 : 0);
    let p = 0.8 * probEnvido(ctx.cre, (e) => e >= umbral) + 0.1;
    if (this.hab.pesca === 'siYDetecta' && this.rivalPodriaEstarPescando(ctx)) p = Math.min(0.95, p + 0.15);
    // El Taita también lleva la cuenta de cuánto quiere este rival en la práctica.
    if (this.hab.perfil === 'completo') {
      const { envidoNoQuiso, envidoRespondio } = this.memoria.perfil;
      p = (p * 4 + (envidoRespondio - envidoNoQuiso)) / (4 + envidoRespondio);
    }
    return p;
  }

  private rivalPodriaEstarPescando(ctx: Contexto): boolean {
    const { v, el } = ctx;
    return v.jugadorMano === el && v.rondas[0]?.cartas[el] !== null && !cantoEnvido(interpretarHistorial(v.historial), el);
  }

  private evCantarEnvido(ctx: Contexto, cantos: readonly CantoEnvido[]): number {
    const pq = this.pRivalQuiereEnvido(ctx, cantos);
    return pq * this.evEnvidoQuerido(ctx, cantos) + (1 - pq) * this.U(ctx, puntosEnvidoNoQuerido(cantos), 0);
  }

  private iniciarEnvido(ctx: Contexto): Accion | null {
    const { v } = ctx;
    const cantos = v.acciones.filter((a): a is Extract<Accion, { tipo: 'cantarEnvido' }> => a.tipo === 'cantarEnvido');
    if (cantos.length === 0) return null;

    // Ir a la pesca: siendo mano, con buen envido, juega callado esperando que le canten.
    const yaJugue = v.rondas[0]?.cartas[ctx.yo] !== null;
    if (ctx.soyMano && !yaJugue && ctx.miEnvido >= 29 && this.hab.pesca !== 'no') {
      let p = this.pers.pesca * (this.hab.pesca === 'aVeces' ? 0.5 : 1);
      if (this.hab.estadoEmocional && estadoEmocional(v, this.memoria) === 'caliente') p *= 1.5;
      if (this.hab.imagen) p /= 1 + this.memoria.imagen.pescasVistas;
      if (this.azar() < p) {
        this.ultimaRazon = 'va a la pesca con el envido';
        return null;
      }
    }

    const base = this.U(ctx, 0, 0);
    const opciones: Opcion[] = [{ accion: { tipo: 'jugarCarta', carta: v.misCartas[0]! }, valor: base }];
    for (const a of cantos) opciones.push({ accion: a, valor: this.evCantarEnvido(ctx, [a.canto]), esCanto: true });
    const elegida = this.elegir(opciones, `calculó ${pct(ctx.pEnvido)} de ganar el envido`);
    if (elegida.tipo === 'cantarEnvido') return elegida;

    // Mentir: cantar envido sin tener, si el marcador lo permite.
    const riesgo = this.valorQuerido(ctx, ['envido'], ctx.el);
    const marcadorPermite = this.hab.mentira === 'obvia' || !leDaElChico(ctx.marcador, riesgo);
    if (ctx.miEnvido < 25 && marcadorPermite && this.azar() < this.probMentira(ctx, 'envido')) {
      this.ultimaRazon = 'miente en el envido';
      return ENVIDO;
    }
    return null;
  }

  private responderEnvido(ctx: Contexto): Accion {
    const { v } = ctx;
    if (this.puede(v, { tipo: 'cantarFlor' })) return { tipo: 'cantarFlor' };
    const cantos = v.envido.cantos;
    const opciones: Opcion[] = [
      { accion: { tipo: 'quiero' }, valor: this.evEnvidoQuerido(ctx, cantos) },
      { accion: { tipo: 'noQuiero' }, valor: this.U(ctx, 0, puntosEnvidoNoQuerido(cantos)) },
    ];
    for (const a of v.acciones) {
      if (a.tipo === 'cantarEnvido') opciones.push({ accion: a, valor: this.evCantarEnvido(ctx, [...cantos, a.canto]), esCanto: true });
    }
    const elegida = this.elegir(opciones, `calculó ${pct(ctx.pEnvido)} de ganar el envido`);
    if (elegida.tipo === 'noQuiero' && this.hab.mentira !== 'obvia') {
      // Subir mintiendo, a veces, si el marcador lo permite.
      const sube = v.acciones.find((a) => a.tipo === 'cantarEnvido');
      if (sube && sube.tipo === 'cantarEnvido') {
        const riesgo = this.valorQuerido(ctx, [...cantos, sube.canto], ctx.el);
        if (!leDaElChico(ctx.marcador, riesgo) && this.azar() < this.probMentira(ctx, 'envido') * 0.5) {
          this.ultimaRazon = 'sube el envido mintiendo';
          return sube;
        }
      }
    }
    return elegida;
  }

  private declarar(ctx: Contexto): Accion {
    const { v, el, miEnvido } = ctx;
    const delRival = v.envido.declaraciones[el];
    this.ultimaRazon = 'declara su envido real';
    if (delRival === null) return { tipo: 'declararEnvido', puntos: miEnvido };
    const aSuperar = delRival.tipo === 'puntos' ? delRival.puntos : -1;
    return miEnvido > aSuperar ? { tipo: 'declararEnvido', puntos: miEnvido } : { tipo: 'sonBuenas' };
  }

  // --- Flor -----------------------------------------------------------------

  private responderFlor(ctx: Contexto): Accion {
    const { v, yo, el, soyMano } = ctx;
    const miFlor = puntosDeFlor(v.misCartasIniciales);
    const p = probFlor(ctx.cre, (f) => miFlor > f || (miFlor === f && soyMano));
    const obj = v.config.puntosPorChico;
    const alResto = (g: Jugador): number => valorContraflorAlResto(v.puntos, obj, g);
    const evQuerida = (valor: (g: Jugador) => number): number =>
      p * this.U(ctx, valor(yo), 0) + (1 - p) * this.U(ctx, 0, valor(el));
    const opciones: Opcion[] = [];
    for (const a of v.acciones) {
      if (a.tipo === 'noQuiero') opciones.push({ accion: a, valor: this.U(ctx, 0, v.flor.nivel === 'contraflorAlResto' ? 6 : 4) });
      if (a.tipo === 'quiero') {
        opciones.push({ accion: a, valor: evQuerida(v.flor.nivel === 'contraflor' ? () => 6 : alResto) });
      }
      if (a.tipo === 'contraflor') {
        opciones.push({ accion: a, valor: 0.5 * evQuerida(() => 6) + 0.5 * this.U(ctx, 4, 0), esCanto: true });
      }
      if (a.tipo === 'contraflorAlResto') {
        opciones.push({ accion: a, valor: 0.5 * evQuerida(alResto) + 0.5 * this.U(ctx, 6, 0), esCanto: true });
      }
    }
    return this.elegir(opciones, `calculó ${pct(p)} de ganar la flor`);
  }

  // --- Truco ----------------------------------------------------------------

  /** Probabilidad de que el rival no quiera un truco: según qué tan flojo lo creemos. */
  private pRivalNoQuiereTruco(ctx: Contexto): number {
    let flojas = 0;
    for (const m of ctx.cre.manos) if (m.potencia < 17) flojas += m.peso;
    const p = ctx.cre.total > 0 ? flojas / ctx.cre.total : 0.4;
    const modelo = 0.05 + 0.75 * p;
    if (this.hab.perfil !== 'completo') return modelo;
    // El Taita mezcla su cálculo con lo que este rival hizo de verdad ante sus trucos.
    const { trucoNoQuiso, trucoRespondio } = this.memoria.perfil;
    return (modelo * 4 + trucoNoQuiso) / (4 + trucoRespondio);
  }

  private evTruco(ctx: Contexto, valor: number): number {
    return ctx.pTruco * this.U(ctx, valor, 0) + (1 - ctx.pTruco) * this.U(ctx, 0, valor);
  }

  private iniciarTruco(ctx: Contexto): Accion | null {
    const { v, est } = ctx;
    if (!this.puede(v, { tipo: 'cantarTruco' })) return null;
    // Cortesía (5.9): no se le canta truco a un 4 en la ronda que define.
    if (esRondaDefinitoria(est) && est.mesaEl === jerarquia({ numero: 4, palo: 'oro' })) {
      this.ultimaRazon = 'cortesía: no se le canta a un 4';
      return null;
    }
    const actual = valorTruco(v.truco.nivel);
    const siguiente = valorTruco((v.truco.nivel + 1) as 1 | 2 | 3);
    const pNo = this.pRivalNoQuiereTruco(ctx);
    const evCantar = pNo * this.U(ctx, actual, 0) + (1 - pNo) * this.evTruco(ctx, siguiente);
    const evCallar = this.evTruco(ctx, actual);
    // Jugada de engaño (mano floja) y nivel "sin patrón": el cálculo define la probabilidad
    // de cantar, nunca la decisión fija, para que no se le pueda leer el juego.
    if (ctx.pTruco < 0.45 && this.hab.mentira === 'sinPatron') {
      const marcadorPermite = !leDaElChico(ctx.marcador, siguiente);
      const p = this.probMixta(ctx, evCantar - evCallar);
      if (marcadorPermite && this.azar() < p) {
        this.ultimaRazon = `engaño con el truco (prob ${p.toFixed(2)})`;
        return { tipo: 'cantarTruco' };
      }
      this.ultimaRazon = 'no mintió esta vez';
      return null;
    }

    const opciones: Opcion[] = [
      { accion: { tipo: 'cantarTruco' }, valor: evCantar, esCanto: true },
      { accion: { tipo: 'jugarCarta', carta: v.misCartas[0]! }, valor: evCallar },
    ];
    const elegida = this.elegir(opciones, `calculó ${pct(ctx.pTruco)} de ganar la mano`);

    if (elegida.tipo === 'cantarTruco') {
      // Callarse con el ancho para que le canten y retrucar (pesca con el truco).
      if (ctx.pTruco > 0.8 && !esRondaDefinitoria(est) && this.hab.pesca !== 'no') {
        const p = (this.pers.pesca * 0.6) / (1 + (this.hab.imagen ? this.memoria.imagen.mentirasDescubiertas : 0));
        if (this.azar() < p) {
          this.ultimaRazon = 'se calla con cartas buenas';
          return null;
        }
      }
      return elegida;
    }

    // Mentir con el truco: si es creíble y el marcador lo permite.
    const marcadorPermite = this.hab.mentira === 'obvia' || !leDaElChico(ctx.marcador, siguiente);
    if (ctx.pTruco < 0.45 && marcadorPermite && this.azar() < this.probMentira(ctx, 'truco')) {
      this.ultimaRazon = 'miente con el truco';
      return { tipo: 'cantarTruco' };
    }
    return null;
  }

  private responderTruco(ctx: Contexto): Accion {
    const { v } = ctx;
    const pendiente = v.truco.pendiente!;
    const siQuiero = valorTruco(pendiente.nivel);
    const siNoQuiero = valorTruco((pendiente.nivel - 1) as 0 | 1 | 2);
    const puedeSubir = this.puede(v, { tipo: 'cantarTruco' });

    if (!this.hab.noQuieroATiempo) {
      // Dominguero: quiere con cartas flojas.
      if (puedeSubir && ctx.pTruco > 0.85) return { tipo: 'cantarTruco' };
      this.ultimaRazon = 'quiere si tiene algo';
      return ctx.pTruco > 0.3 ? { tipo: 'quiero' } : { tipo: 'noQuiero' };
    }
    if (this.azar() < this.hab.errores) {
      this.ultimaRazon = 'error a propósito';
      return this.azar() < 0.5 ? { tipo: 'quiero' } : { tipo: 'noQuiero' };
    }

    const opciones: Opcion[] = [
      { accion: { tipo: 'quiero' }, valor: this.evTruco(ctx, siQuiero) },
      { accion: { tipo: 'noQuiero' }, valor: this.U(ctx, 0, siNoQuiero) },
    ];
    if (puedeSubir) {
      const masAlto = valorTruco((pendiente.nivel + 1) as 2 | 3);
      const pNo = 0.5 * this.pRivalNoQuiereTruco(ctx);
      opciones.push({
        accion: { tipo: 'cantarTruco' },
        valor: pNo * this.U(ctx, siQuiero, 0) + (1 - pNo) * this.evTruco(ctx, masAlto),
        esCanto: true,
      });
    }
    return this.elegir(opciones, `calculó ${pct(ctx.pTruco)} de ganar la mano`);
  }

  // --- Dominguero: reglas simples de principiante ---------------------------

  /**
   * Canta según lo que tiene, sin leer al rival ni el marcador. Quiere con cartas flojas,
   * miente de forma obvia (siempre después de ganar primera) y tira la más alta de entrada.
   */
  private decidirComoPrincipiante(ctx: Contexto): Accion {
    const { v, miEnvido, est } = ctx;
    const puede = (a: Accion): boolean => this.puede(v, a);
    const canto = (c: CantoEnvido): Accion => ({ tipo: 'cantarEnvido', canto: c });
    this.ultimaRazon = 'juega como principiante: canta según lo que tiene';

    if (puede({ tipo: 'cantarFlor' })) return { tipo: 'cantarFlor' };
    switch (v.fase) {
      case 'declarandoEnvido':
        return this.declarar(ctx);
      case 'respondiendoFlor': {
        const miFlor = puntosDeFlor(v.misCartasIniciales);
        if (miFlor >= 30 && puede({ tipo: 'quiero' })) return { tipo: 'quiero' };
        if (miFlor >= 33 && puede({ tipo: 'contraflor' })) return { tipo: 'contraflor' };
        return { tipo: 'noQuiero' };
      }
      case 'respondiendoEnvido': {
        const hayFalta = v.envido.cantos.includes('faltaEnvido');
        if (miEnvido >= 31 && puede(canto('realEnvido'))) return canto('realEnvido');
        return miEnvido >= (hayFalta ? 30 : 27) ? { tipo: 'quiero' } : { tipo: 'noQuiero' };
      }
      case 'respondiendoTruco':
        if (puede(ENVIDO) && miEnvido >= 27) return ENVIDO;
        if (puede({ tipo: 'cantarTruco' }) && ctx.pTruco > 0.85) return { tipo: 'cantarTruco' };
        return ctx.pTruco > 0.3 ? { tipo: 'quiero' } : { tipo: 'noQuiero' };
      default: {
        if (miEnvido >= 32 && puede(canto('faltaEnvido'))) return canto('faltaEnvido');
        if (miEnvido >= 30 && puede(canto('realEnvido'))) return canto('realEnvido');
        if (miEnvido >= 27 && puede(ENVIDO)) return ENVIDO;
        if (puede({ tipo: 'cantarTruco' }) && !(esRondaDefinitoria(est) && est.mesaEl === 1)) {
          const ganePrimera = est.res[0] === 0;
          if (potencia(v.misCartas) >= 21 || (ganePrimera && this.azar() < 0.9)) return { tipo: 'cantarTruco' };
        }
        return this.cartaDePrincipiante(ctx);
      }
    }
  }

  /** Si hay una carta del rival en la mesa, la mata con la más baja que pueda; si no, la más alta. */
  private cartaDePrincipiante(ctx: Contexto): Accion {
    const { v, est } = ctx;
    const ordenadas = [...v.misCartas].sort((a, b) => jerarquia(a) - jerarquia(b));
    if (this.azar() < this.hab.errores) {
      return { tipo: 'jugarCarta', carta: ordenadas[Math.floor(this.azar() * ordenadas.length)]! };
    }
    if (est.mesaEl >= 0) {
      const mata = ordenadas.find((c) => jerarquia(c) > est.mesaEl);
      return { tipo: 'jugarCarta', carta: mata ?? ordenadas[0]! };
    }
    return { tipo: 'jugarCarta', carta: ordenadas[ordenadas.length - 1]! };
  }

  // --- Cartas ---------------------------------------------------------------

  private jugarCarta(ctx: Contexto): Accion {
    const { v, est } = ctx;
    const evaluadas = evaluarCartas(est, ctx.cre);
    const jugar = (carta: Carta): Accion => ({ tipo: 'jugarCarta', carta });

    if (this.azar() < this.hab.errores) {
      this.ultimaRazon = 'error a propósito con la carta';
      if (this.config.dificultad === 'dominguero') {
        // Tira la más alta de entrada.
        return jugar([...v.misCartas].sort((a, b) => jerarquia(b) - jerarquia(a))[0]!);
      }
      return jugar(v.misCartas[Math.floor(this.azar() * v.misCartas.length)]!);
    }

    const mejor = Math.max(...evaluadas.map((e) => e.prob));
    const parejas = evaluadas.filter((e) => e.prob >= mejor - 0.02).map((e) => e.carta);
    this.ultimaRazon = `elige la carta que más chances le da (${pct(mejor)} de ganar la mano)`;
    if (parejas.length === 1 || this.hab.cartaFuerte === 'no') return jugar(parejas[0]!);

    // Entre cartas igual de buenas: esconder la alta en primera (según personalidad) o variar.
    const enPrimera = est.res.length === 0;
    if (enPrimera && this.azar() < this.pers.escondeAltas) {
      return jugar([...parejas].sort((a, b) => jerarquia(a) - jerarquia(b))[0]!);
    }
    return jugar(parejas[Math.floor(this.azar() * parejas.length)]!);
  }
}
