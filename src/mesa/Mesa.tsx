// Mesa de juego (DISENO.md 6.4): paño con luz cenital, rival arriba, rondas en el centro, tu mano
// abajo y los cantos al alcance del pulgar. El movimiento llega en la etapa 3c.
import { BotonReglas } from '../reglas/Reglas';
import { animate, motion, useAnimate, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  aplicarAccion,
  crearPartido,
  idCarta,
  mismaCarta,
  nombreCarta,
  puntosDeEnvido,
  quienActua,
  semillaSegura,
  vistaDelJugador,
  type Accion,
  type Carta,
  type Config,
  type Jugador,
  type Partido,
  type VistaJugador,
} from '../motor';
import { JugadorIA, type ConfigIA } from '../ia/decision';
import { NOMBRES_DIFICULTAD } from '../ia/niveles';
import { retrato, type IdRetrato, type IdReverso } from '../arte/catalogo';
import type { Rival } from '../arte/rival';
import { Retrato } from '../pantallas/Retrato';
import { Reverso } from '../pantallas/Reverso';
import { Fosforos } from './Fosforos';
import { Naipe } from './Naipe';
import { mereceRevelacion, nivelDeEvento, type Evento } from './efectos';
import { Revelacion } from './Revelacion';
import type { AjustesEfectos } from '../perfil/ajustes';
import { sonidosDeJugada } from '../sonido/eventos';
import { sonido } from '../sonido/motor';
import { dichoDeAccion, ganaDiciendo, Locutor, momentosDe, type Dicho } from '../sonido/locutor';
import { archivoCanto } from '../sonido/guion';
import { etiquetaAccion, fraseDeAccion, lineasDelResumen } from './textos';
import { girarVista, partidoDesdeVista } from '../online/vistaAparente';
import { FRASES_RAPIDAS, type MensajeSala } from '../online/salas';

/**
 * Para jugar online (Fase 5d): la partida vive en el servidor. La mesa recibe tu vista, manda tus
 * jugadas y escucha las del rival. Sin esto, juega contra la máquina como siempre.
 */
export interface FuenteOnline {
  /** Lo que ves desde tu silla, tal como lo manda el servidor (puede ser la silla 0 o la 1). */
  vistaInicial: VistaJugador;
  /** Manda tu jugada; devuelve tu vista nueva, o el mensaje de error del servidor. */
  jugar: (accion: Accion) => Promise<VistaJugador | string>;
  /** Avisa cada vez que cambia tu vista (jugó el otro). Devuelve cómo dejar de escuchar. */
  escuchar: (alCambiar: (vista: VistaJugador) => void) => () => void;
  /** El nombre que eligió tu amigo. */
  nombreRival: string;
  /** El rival no jugó en 30 s: pedirle al servidor que juegue por él. */
  reclamarTiempo: () => Promise<{ ok: true } | { ok: false; faltanMs?: number }>;
  /** Canal de mensajes de la sala: frases rápidas, versos y revancha. */
  abrirCanal: (
    alRecibir: (m: MensajeSala) => void,
    alCambiarConectados: (n: number) => void,
  ) => { enviar: (m: MensajeSala) => void; cerrar: () => void };
  /** Te vas de la partida: gana el otro, al instante. */
  abandonar: () => Promise<void>;
  /** El otro estuvo desconectado 1 minuto y medio (juego pausado): pedir la victoria. */
  reclamarAusencia: () => Promise<{ ok: true } | { ok: false; faltanMs?: number }>;
  /** Al terminar: crea la sala de la revancha y le avisa al otro. */
  pedirRevancha: (enviar: (m: MensajeSala) => void) => void;
  /** El otro pidió revancha: entrar a su sala. */
  aceptarRevancha: (codigo: string) => void;
}

/** Segundos por jugada online (el servidor controla lo mismo con su reloj). */
const PLAZO_ONLINE = 30;
/** Segundos que se espera a un rival desconectado, con el juego pausado, antes de ganar. */
const ESPERA_DESCONECTADO = 90;

const aparente = (v: VistaJugador): Partido => partidoDesdeVista(girarVista(v));

const YO: Jugador = 0;
const RIVAL: Jugador = 1;

export function Mesa({
  config,
  configIA,
  rival,
  retratoJugador,
  reverso,
  efectos,
  onTerminar,
  onSalir,
  online,
}: {
  config: Config;
  /** Solo contra la máquina. */
  configIA?: ConfigIA;
  rival: Rival;
  /** Tu personaje: con su voz se oyen tus cantos. */
  retratoJugador: IdRetrato;
  /** Reverso elegido por el jugador: es el que se ve en las cartas del rival. */
  reverso: IdReverso;
  efectos: AjustesEfectos;
  /** Se llama una sola vez cuando termina el partido. */
  onTerminar: (gane: boolean) => void;
  onSalir: () => void;
  online?: FuenteOnline;
}) {
  const [partido, setPartido] = useState<Partido>(() => {
    if (online) return aparente(online.vistaInicial);
    const p = crearPartido(config, semillaSegura());
    // Solo en desarrollo: ?puntos=29-29 arranca con ese tanteador, para probar el final de un chico.
    const puntos = import.meta.env.DEV ? new URLSearchParams(location.search).get('puntos')?.match(/^(\d+)-(\d+)$/) : null;
    if (puntos) p.puntos = [Number(puntos[1]), Number(puntos[2])];
    return p;
  });
  const [historial, setHistorial] = useState<string[]>([]);
  const ia = useRef<JugadorIA>(new JugadorIA(configIA ?? { dificultad: 'canchero', personalidad: 'laTurca' }, semillaSegura()));
  /** El estado más reciente, para lo que llega del servidor fuera del render. */
  const partidoActual = useRef(partido);
  partidoActual.current = partido;
  const [errorOnline, setErrorOnline] = useState<string | null>(null);
  /** Online: canal de mensajes (frases, versos, revancha), hoja de frases y revancha pedida por el otro. */
  const canal = useRef<{ enviar: (m: MensajeSala) => void; cerrar: () => void } | null>(null);
  const [eligiendoFrase, setEligiendoFrase] = useState(false);
  const [revanchaDe, setRevanchaDe] = useState<string | null>(null);
  /** Online: el rival se fue con "Salir" (la desconexión se sigue con `desconectadoDesde`). */
  const [rivalSeFue, setRivalSeFue] = useState(false);
  const vioAlRival = useRef(false);
  /** Desde cuándo está desconectado el rival (juego pausado), o null si está. */
  const [desconectadoDesde, setDesconectadoDesde] = useState<number | null>(null);
  const reclamandoAusencia = useRef(false);
  /** Online: cuándo empezó el turno actual (cada cambio de la partida lo reinicia) y la hora. */
  const [inicioTurno, setInicioTurno] = useState(() => Date.now());
  const [ahora, setAhora] = useState(() => Date.now());
  const reclamando = useRef(false);
  useEffect(() => {
    setInicioTurno(Date.now());
    reclamando.current = false;
  }, [partido]);
  useEffect(() => {
    if (!online) return;
    const t = setInterval(() => setAhora(Date.now()), 500);
    return () => clearInterval(t);
  }, [online]);
  /** Lo que pensó el rival en esta mano: se muestra recién cuando termina. */
  const pensamientos = useRef<string[]>([]);
  const manoRevisada = useRef(0);
  const partidoAnotado = useRef(false);
  /** Cartel fileteado con el último canto (dura un momento en el centro del paño). */
  const [cartel, setCartel] = useState<{ texto: string; quien: Jugador; clave: number } | null>(null);
  const [saliendo, setSaliendo] = useState(false);
  /** Movimiento: la mesa se sacude con las jugadas grandes (skill game-feel). */
  const [alcance, animar] = useAnimate<HTMLElement>();
  const reducir = useReducedMotion() ?? false;
  /** Ronda recién ganada, para el destello de la carta ganadora. */
  const [destello, setDestello] = useState<{ ronda: number; clave: number } | null>(null);
  /** Carta tocada una vez (con el segundo toque se juega). */
  const [elegida, setElegida] = useState<string | null>(null);
  const arrastrando = useRef(false);
  /** Al abrirse la hoja del envido, el foco va al número sugerido (función estable: no roba el foco). */
  const enfocarEnvido = useCallback(
    (el: HTMLElement | null) => el?.querySelector<HTMLButtonElement>('.numero.sugerido, .numero')?.focus(),
    [],
  );
  /** Voces (Fase 4e): qué dice cada uno, los globos y la fila para que no se pisen. */
  const locutor = useRef(new Locutor(Math.random));
  const [globo, setGlobo] = useState<{ quien: Jugador; texto: string; clave: number } | null>(null);
  const [hablando, setHablando] = useState(false);
  const colaDeVoces = useRef<Promise<void>>(Promise.resolve());
  const [eligiendoVerso, setEligiendoVerso] = useState(false);
  /** Interruptor "Sumar truco" para cantar envido y truco de una vez. */
  const [conTruco, setConTruco] = useState(false);
  /** Al abrirse la hoja de versos, el foco va al primer verso. */
  const enfocarPrimero = useCallback((el: HTMLElement | null) => el?.querySelector<HTMLButtonElement>('.verso')?.focus(), []);
  /** Manos cuya revelación ya se vio. */
  const [revelada, setRevelada] = useState(0);

  const esMujer = (id: IdRetrato): boolean => retrato(id).apodo.startsWith('La ');
  const retratoDe = (j: Jugador): IdRetrato => (j === YO ? retratoJugador : rival.retrato);

  /** Dice en orden lo que corresponde, con globo para versos y frases. La IA espera a que termine. */
  function hablar(dichos: (Dicho & { globo: boolean })[]) {
    colaDeVoces.current = colaDeVoces.current.then(async () => {
      setHablando(true);
      for (const d of dichos) {
        if (d.globo) setGlobo({ quien: d.quien, texto: d.texto, clave: Date.now() + Math.random() });
        await sonido.reproducir('voces', `voces/${retratoDe(d.quien)}/${d.archivo}`);
      }
      setHablando(false);
    });
  }

  function aplicar(j: Jugador, accion: Accion, versoElegido?: Dicho) {
    // De dónde sale tu carta (la mano o donde la soltaste), para que vuele hasta el paño.
    if (j === YO && accion.tipo === 'jugarCarta') {
      const id = idCarta(accion.carta);
      anotarOrigen(id, document.querySelector(`[data-carta="${id}"]`));
    }
    if (online) {
      // Online: la jugada la valida y la aplica el servidor; acá se presenta cuando vuelve.
      if (j !== YO) return;
      setErrorOnline(null);
      // El verso le llega al otro por el canal de la sala, para que lo oiga con tu voz.
      if (versoElegido) canal.current?.enviar({ tipo: 'verso', archivo: versoElegido.archivo, texto: versoElegido.texto });
      void online.jugar(accion).then((r) => {
        if (typeof r === 'string') {
          if (accion.tipo !== 'repartir') setErrorOnline(r); // repartir lo puede hacer cualquiera: si ganó el otro, listo
          return;
        }
        presentar(partidoActual.current, aparente(r), YO, accion, versoElegido);
      });
      return;
    }
    const r = aplicarAccion(partido, j, accion);
    if (!r.ok) return;
    presentar(partido, r.partido, j, accion, versoElegido);
  }

  /** Voces, sonidos, carteles e historial de una jugada (de cualquiera de los dos), y el estado nuevo. */
  function presentar(partido: Partido, despues: Partido, j: Jugador, accion: Accion, versoElegido?: Dicho) {
    const r = { partido: despues };
    if (j === YO) {
      setConTruco(false);
      setEligiendoVerso(false);
    }
    // Voz: el verso (que ya incluye el canto) o el canto solo; después, quizás, una frase del rival.
    const dichos: (Dicho & { globo: boolean })[] = [];
    const verso =
      j === YO
        ? (versoElegido ?? null)
        : online
          ? null
          : locutor.current.versoDeLaIA(partido, j, accion, esMujer(retratoJugador), r.partido);
    // El rival dice UNA sola cosa por jugada (verso, "¡por atrevido!" o una frase), con el ritmo del
    // locutor: descansa después de hablar. Los cantos solos ("¡Truco!", "Quiero") salen siempre.
    let rivalHablo = j === RIVAL && verso !== null;
    if (verso) dichos.push({ ...verso, globo: true });
    else {
      const canto = dichoDeAccion(partido, j, accion, etiquetaAccion(partido, accion));
      if (canto) dichos.push({ ...canto, globo: false });
    }
    // Le gana al número del otro: "...¡por atrevido!" (la mitad de las veces, para que no canse).
    const conGanas = j === YO || (!rivalHablo && locutor.current.ganasDeHablar() > 0); // el rival, si no descansa
    if (ganaDiciendo(partido, j, accion) && conGanas && Math.random() < 0.5) {
      dichos.push({ quien: j, archivo: archivoCanto('porAtrevido'), texto: '¡Por atrevido!', globo: true });
      if (j === RIVAL) rivalHablo = true;
    }
    const momentos = momentosDe(partido, r.partido, j, accion, RIVAL);
    const finDelPartido = momentos.includes('ganaPartido') || momentos.includes('pierdePartido');
    const frase = momentos.length > 0 && (!rivalHablo || finDelPartido) ? locutor.current.frase(rival.retrato, momentos, RIVAL) : null;
    if (frase) {
      dichos.push({ ...frase, globo: true });
      rivalHablo = true;
    }
    if (!online) locutor.current.registrarJugada(rivalHablo);
    if (dichos.length > 0) hablar(dichos);
    setHistorial((h) => [fraseDeAccion(partido, j, accion), ...h].slice(0, 10));
    if (!['jugarCarta', 'repartir', 'mostrarCartas'].includes(accion.tipo)) {
      setCartel({ texto: etiquetaAccion(partido, accion), quien: j, clave: Date.now() });
    }
    setPartido(r.partido);
    const evento = nivelDeEvento(partido, r.partido, j, accion);
    const sonidos = sonidosDeJugada(partido, r.partido, j, accion, evento);
    if (accion.tipo === 'jugarCarta' && !reducir) setTimeout(() => sonido.efectos(sonidos), DURACION_VUELO * 1000 - 60);
    else sonido.efectos(sonidos);
    if (evento) sentir(evento);
  }

  /** Efectos proporcionales al nivel (DISENO.md 9), respetando ajustes y "reducir movimiento". */
  function sentir(e: Evento) {
    if (e.rondaDefinida !== null && efectos.destellos && !reducir) setDestello({ ronda: e.rondaDefinida, clave: Date.now() });
    if (e.nivel < 3) return;
    if (efectos.sacudir && !reducir && alcance.current) {
      const a = e.nivel === 4 ? 9 : 4;
      void animar(alcance.current, { x: [0, -a, a, -a * 0.6, a * 0.6, -a * 0.25, 0] }, { duration: e.nivel === 4 ? 0.55 : 0.35 });
    }
    // El navegador solo deja vibrar después de que el jugador tocó la pantalla.
    const nav = globalThis.navigator as Navigator & { userActivation?: { hasBeenActive: boolean } };
    if (efectos.vibrar && nav?.userActivation?.hasBeenActive) nav.vibrate?.(e.nivel === 4 ? [50, 40, 90] : 35);
  }

  // El destello dura un instante.
  useEffect(() => {
    if (!destello) return;
    const t = setTimeout(() => setDestello(null), 700);
    return () => clearTimeout(t);
  }, [destello]);

  // Al sentarse, el rival saluda.
  useEffect(() => {
    const t = setTimeout(() => {
      const saludo = locutor.current.frase(rival.retrato, ['sentarse'], RIVAL);
      if (saludo) hablar([{ ...saludo, globo: true }]);
    }, 700);
    return () => clearTimeout(t);
    // Solo al montar la mesa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Online: lo que manda el otro por el canal de la sala.
  useEffect(() => {
    if (!online) return;
    canal.current = online.abrirCanal(
      (m) => {
        if (m.tipo === 'frase') setGlobo({ quien: RIVAL, texto: m.texto, clave: Date.now() });
        else if (m.tipo === 'verso') hablar([{ quien: RIVAL, archivo: m.archivo, texto: m.texto, globo: true }]);
        else if (m.tipo === 'meVoy') setRivalSeFue(true);
        else setRevanchaDe(m.codigo);
      },
      (n) => {
        if (n >= 2) vioAlRival.current = true;
        const desconectado = vioAlRival.current && n < 2;
        // Pausa: mientras no está, no corre ningún reloj. Al volver, 30 s nuevos para los dos.
        setDesconectadoDesde((d) => (desconectado ? (d ?? Date.now()) : null));
        if (!desconectado) setInicioTurno(Date.now());
      },
    );
    return () => canal.current?.cerrar();
    // Un solo canal por mesa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Online: las jugadas del rival llegan del servidor. Se leen del historial de la mano para que
  // suenen su canto y sus efectos como contra la máquina.
  useEffect(() => {
    if (!online) return;
    return online.escuchar((vista) => {
      const antes = partidoActual.current;
      const nuevo = aparente(vista);
      const mismaMano = nuevo.manoActual.numero === antes.manoActual.numero;
      const delRival = mismaMano
        ? nuevo.manoActual.historial.slice(antes.manoActual.historial.length).filter((e) => e.jugador === RIVAL)
        : [];
      const ultima = delRival[delRival.length - 1];
      if (ultima) presentar(antes, nuevo, RIVAL, ultima.accion);
      else setPartido(nuevo);
    });
    // Una sola suscripción por mesa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Online: si al rival se le venció el tiempo, se le pide al servidor que juegue por él. Si el
  // servidor dice que todavía falta (los relojes no coinciden), se espera lo que dice.
  useEffect(() => {
    if (!online || pausado || restante === null || restante > -1 || v.actua !== RIVAL || reclamando.current) return;
    reclamando.current = true;
    void online.reclamarTiempo().then((r) => {
      if (!r.ok) {
        setInicioTurno(Date.now() - (PLAZO_ONLINE * 1000 - (r.faltanMs ?? 3000)));
        reclamando.current = false;
      }
    });
  });

  // Online: el rival no volvió en 1:30 con el juego pausado: se pide la victoria al servidor.
  useEffect(() => {
    if (!online || restanteAusencia === null || restanteAusencia > 0 || reclamandoAusencia.current) return;
    reclamandoAusencia.current = true;
    void online.reclamarAusencia().then((r) => {
      if (!r.ok) {
        // El servidor cuenta desde la última jugada: si dice que falta, se espera eso.
        setDesconectadoDesde(Date.now() - (ESPERA_DESCONECTADO * 1000 - (r.faltanMs ?? 5000)));
        reclamandoAusencia.current = false;
      }
    });
  });

  // El globo dura según lo largo del texto (para que se llegue a leer).
  useEffect(() => {
    if (!globo) return;
    const t = setTimeout(() => setGlobo(null), Math.max(2600, globo.texto.length * 70));
    return () => clearTimeout(t);
  }, [globo]);

  // El cartel del canto se va solo.
  useEffect(() => {
    if (!cartel) return;
    const t = setTimeout(() => setCartel(null), 1800);
    return () => clearTimeout(t);
  }, [cartel]);

  function repartir() {
    if (!online) ia.current.aprender(vistaDelJugador(partido, RIVAL)); // aprende con lo que se vio, incluido si mostraste
    pensamientos.current = [];
    aplicar(YO, { tipo: 'repartir' });
  }

  // Turno del rival: decide con su propia vista, después de una pausa que varía.
  useEffect(() => {
    if (online || quienActua(partido) !== RIVAL || hablando) return; // espera a que termine de hablar
    const pausa = 500 + Math.random() * 900;
    const t = setTimeout(() => {
      const accion = ia.current.decidir(vistaDelJugador(partido, RIVAL));
      pensamientos.current.push(`${etiquetaAccion(partido, accion)}: ${ia.current.ultimaRazon}`);
      aplicar(RIVAL, accion);
    }, pausa);
    return () => clearTimeout(t);
  });

  // Al terminar la mano, el rival decide si muestra sus cartas para boquear (una sola vez).
  useEffect(() => {
    const m = partido.manoActual;
    if (online || !m.resumen || manoRevisada.current === m.numero) return;
    manoRevisada.current = m.numero;
    if (ia.current.quiereMostrar(vistaDelJugador(partido, RIVAL))) {
      pensamientos.current.push('Mostrar cartas: le ganó mintiendo y te boquea');
      aplicar(RIVAL, { tipo: 'mostrarCartas' });
    }
  });

  // Al terminar el partido se anota en las estadísticas del jugador (una sola vez).
  useEffect(() => {
    if (partido.ganador === null || partidoAnotado.current) return;
    partidoAnotado.current = true;
    onTerminar(partido.ganador === YO);
  });

  /** Salir a mitad del partido es abandonarlo: se anota como perdido (decisión de Eric). */
  function abandonar() {
    if (online) {
      // Online: el otro se entera al instante y el servidor le da el partido.
      canal.current?.enviar({ tipo: 'meVoy' });
      void online.abandonar().finally(onSalir);
      return;
    }
    if (partido.ganador === null && !partidoAnotado.current) {
      partidoAnotado.current = true;
      onTerminar(false);
    }
    onSalir();
  }

  const v = vistaDelJugador(partido, YO);
  const cartasJugables = v.acciones.filter((a): a is Extract<Accion, { tipo: 'jugarCarta' }> => a.tipo === 'jugarCarta');
  // "Envido y truco" (REGLAS 4.8): en vez de tres botones más, un interruptor "Sumar truco"
  // convierte los botones del envido en "Envido y truco", "Real envido y truco", etc.
  const hayDoble = v.acciones.some((a) => a.tipo === 'cantarEnvidoYTruco');
  const doble = conTruco && hayDoble;
  const cantos = v.acciones.filter((a) => {
    if (a.tipo === 'jugarCarta' || a.tipo === 'declararEnvido' || a.tipo === 'sonBuenas' || a.tipo === 'repartir') return false;
    if (a.tipo === 'cantarEnvidoYTruco') return doble;
    if (doble && (a.tipo === 'cantarEnvido' || a.tipo === 'cantarTruco')) return false;
    return true;
  });
  // Hoja del envido: los números y "Son buenas" juntos (antes "Son buenas" quedaba tapado abajo).
  const declaraciones = v.acciones.filter((a) => a.tipo === 'declararEnvido' || a.tipo === 'sonBuenas');
  const declaroElRival = v.envido.declaraciones[RIVAL];
  const alcanzaMiEnvido = v.acciones.some((a) => a.tipo === 'declararEnvido' && a.puntos === puntosDeEnvido(v.misCartasIniciales));
  // Versos que podés decir ahora: cada uno hace su canto (el verso termina en el canto).
  const opcionesVerso =
    v.actua === YO
      ? v.acciones.flatMap((a) =>
          locutor.current.versosDisponibles(partido, YO, a, esMujer(rival.retrato)).map((verso) => ({ accion: a, verso })),
        )
      : [];
  const misPuntosEnvido = puntosDeEnvido(v.misCartasIniciales);

  const mostrarRevelacion = mereceRevelacion(partido) && revelada !== v.numeroDeMano;
  // Online: cuenta regresiva del que tiene que jugar (se muestra en los últimos 10 segundos).
  // Rival desconectado: el juego se pausa (sin relojes ni jugadas) hasta que vuelva o pase 1:30.
  const pausado = !!online && desconectadoDesde !== null && !rivalSeFue && v.fase !== 'partidoTerminado';
  const restanteAusencia = pausado ? Math.max(0, Math.ceil(ESPERA_DESCONECTADO - (ahora - desconectadoDesde!) / 1000)) : null;
  const restante = online && !pausado && v.actua !== null ? Math.ceil(PLAZO_ONLINE - (ahora - inicioTurno) / 1000) : null;
  const enEspera = v.actua === RIVAL;
  const objetivo = config.puntosPorChico;
  const apodo = online ? online.nombreRival : retrato(rival.retrato).apodo;
  const pronombre = retrato(rival.retrato).apodo.startsWith('La ') ? 'ella' : 'él';

  return (
    // Mantener apretada una carta no abre el menú de Android (guardar imagen, etc.).
    <main className="mesa" ref={alcance} onContextMenu={(e) => e.preventDefault()}>
      <h1 className="solo-lector">Mesa de truco contra {apodo}</h1>
      <header className="cabecera-mesa">
        <div className={`rival-cara ${enEspera ? 'pensando' : ''}`}>
          <Retrato id={rival.retrato} ancho={52} redondo decorativo />
          <div>
            <p className="apodo">{apodo}</p>
            <p className="detalle">{enEspera ? 'pensando…' : online ? 'Online' : NOMBRES_DIFICULTAD[configIA?.dificultad ?? 'canchero']}</p>
          </div>
        </div>
        <div className="anotador" aria-label="Anotador">
          <Fosforos nombre="Vos" puntos={v.puntos[YO]} objetivo={objetivo} />
          <Fosforos nombre={apodo.replace(/^(El|La) /, '')} puntos={v.puntos[RIVAL]} objetivo={objetivo} />
          <p className="chicos">
            Chicos {v.chicos[YO]}-{v.chicos[RIVAL]} · {v.jugadorMano === YO ? 'Sos mano' : 'Sos pie'}
          </p>
        </div>
      </header>

      <section className="mano-rival" aria-label={`El rival tiene ${v.cartasEnManoDelRival} cartas`}>
        {Array.from({ length: v.cartasEnManoDelRival }, (_, i) => (
          <Reverso key={i} id={reverso} ancho={64} />
        ))}
        {v.jugadorMano === RIVAL && <Mazo reverso={reverso} texto={`Mazo: ${apodo} es mano y juega primero`} />}
      </section>

      <section className="pano" aria-label="Cartas jugadas">
        <div className="luz" aria-hidden="true" />
        {[0, 1, 2].map((i) => {
          // Las tres rondas siempre están en el paño, aunque todavía no se hayan jugado.
          const r = v.rondas[i];
          const resultado = r?.resultado ?? null;
          return (
            <div key={i} className={`ronda ${resultado === null ? '' : 'jugada'}`}>
              <span className="titulo">{['Primera', 'Segunda', 'Tercera'][i]}</span>
              <Hueco
                carta={r?.cartas[RIVAL] ?? null}
                gana={resultado === RIVAL}
                pierde={resultado === YO}
                destello={destello?.ronda === i && resultado === RIVAL}
                reducir={reducir}
                columna={i}
                deRival
                reverso={reverso}
              />
              <Hueco
                carta={r?.cartas[YO] ?? null}
                gana={resultado === YO}
                pierde={resultado === RIVAL}
                destello={destello?.ronda === i && resultado === YO}
                reducir={reducir}
                columna={i}
                reverso={reverso}
              />
              <span className="resultado">
                {resultado === null ? '' : resultado === 'parda' ? 'Parda' : resultado === YO ? 'Ganaste' : `Ganó ${pronombre}`}
              </span>
            </div>
          );
        })}
        {globo && (
          <p key={globo.clave} className={`globo ${globo.quien === YO ? 'mio' : 'suyo'}`} role="status">
            <span className="solo-lector">{globo.quien === YO ? 'Vos decís' : `${apodo} dice`}: </span>
            {globo.texto}
          </p>
        )}
        {cartel && (
          <div key={cartel.clave} className={`cartel-canto ${cartel.quien === YO ? 'mio' : 'suyo'}`} role="status">
            <span className="quien">{cartel.quien === YO ? 'Vos' : apodo}</span>
            <span className="texto">{cartel.texto}</span>
          </div>
        )}
      </section>

      <p className={`estado ${enEspera ? 'espera' : ''}`} role="status">
        {elegida && v.fase === 'jugando' && v.actua === YO ? 'Tocala de nuevo o arrastrala al paño para jugarla.' : textoDeEstado(partido, v)}
      </p>
      {pausado && restanteAusencia !== null && <div className="velo-pausa" aria-hidden="true" />}
      {pausado && restanteAusencia !== null && (
        <section className="hoja pausa" aria-label="Juego pausado" role="status">
          <h2>{apodo} se desconectó</h2>
          <p>
            El juego está en pausa. Si vuelve, siguen donde estaban; si no vuelve en{' '}
            <strong>
              {Math.floor(restanteAusencia / 60)}:{String(restanteAusencia % 60).padStart(2, '0')}
            </strong>
            , ganás el partido.
          </p>
        </section>
      )}
      {restante !== null && restante <= 10 && restante >= 0 && (
        <p className={`estado cuenta-regresiva ${v.actua === YO ? 'mia' : ''}`} role="timer" aria-live="polite">
          {v.actua === YO ? `Te quedan ${restante} s` : `${apodo} tiene ${restante} s`}
        </p>
      )}
      {errorOnline && (
        <p className="estado error-online" role="alert">
          {errorOnline}
        </p>
      )}

      <section className="mi-mano" aria-label="Tus cartas">
        {v.jugadorMano === YO && <Mazo reverso={reverso} texto="Mazo: sos mano y jugás primero" />}
        {v.misCartas.map((c) => {
          const accion = cartasJugables.find((a) => mismaCarta(a.carta, c));
          const id = idCarta(c);
          const jugar = (): void => {
            setElegida(null);
            if (accion) aplicar(YO, accion);
          };
          return (
            <motion.button
              key={id}
              data-carta={id}
              className={`carta-mia ${elegida === id ? 'elegida' : ''}`}
              // No jugable (por ejemplo, mientras respondés un envido): no se tira ni se arrastra, pero
              // sigue el zoom. Con `disabled` el navegador no le pasaba el dedo ni el mouse.
              aria-disabled={!accion}
              aria-pressed={elegida === id}
              aria-label={`${nombreCarta(c)}. Tocá dos veces o arrastrala al paño para jugarla`}
              // Arrastre (skill gestures): la carta va pegada al dedo y, si no se suelta sobre el
              // paño, vuelve rápido a la mano con un resorte.
              drag={accion ? true : false}
              dragSnapToOrigin
              dragElastic={0.25}
              dragTransition={{ bounceStiffness: 500, bounceDamping: 30 }}
              onDragStart={() => (arrastrando.current = true)}
              onDragEnd={(_, info) => {
                setTimeout(() => (arrastrando.current = false), 0);
                if (info.offset.y < -110 || info.velocity.y < -650) jugar();
              }}
              // Relojeo: mantenerla apretada la levanta y la inclina, como mirándola de canto.
              // Zoom para confirmar qué carta es: con el mouse encima o manteniendo el dedo.
              whileTap={reducir ? { scale: 1.5, zIndex: 5 } : { y: -14, rotateX: 16, scale: 1.5, zIndex: 5 }}
              whileHover={{ scale: 1.5, y: reducir ? 0 : -10, zIndex: 5 }}
              animate={{ y: elegida === id ? -18 : 0 }}
              style={{ transformPerspective: 700, touchAction: 'none' }}
              onClick={() => {
                if (arrastrando.current || !accion) return;
                if (elegida === id) jugar();
                else setElegida(id);
              }}
            >
              <Naipe carta={c} ancho={104} decorativo />
            </motion.button>
          );
        })}
      </section>

      {cantos.length > 0 && v.fase !== 'manoTerminada' && v.fase !== 'partidoTerminado' && (
        <section className="acciones" aria-label="Cantos">
          {opcionesVerso.length > 0 && (
            <button className="boton decir-verso" onClick={() => setEligiendoVerso(true)}>
              Decir un verso
            </button>
          )}
          {hayDoble && (
            <button className="boton sumar-truco" aria-pressed={conTruco} onClick={() => setConTruco((x) => !x)}>
              {conTruco ? '✓ Con truco' : 'Sumar truco'}
            </button>
          )}
          {cantos.map((a, i) => (
            <button
              key={i}
              className={`boton ${a.tipo === 'irseAlMazo' ? 'peligro' : a.tipo === 'noQuiero' ? '' : 'principal'}`}
              onClick={() => aplicar(YO, a)}
            >
              {etiquetaAccion(partido, a)}
            </button>
          ))}
        </section>
      )}

      <footer className="pie-mesa">
        <span className="nota">Tu envido: {misPuntosEnvido}</span>
        {online && (
          <button className="enlace" onClick={() => setEligiendoFrase(true)}>
            Frases
          </button>
        )}
        <details className="historial">
          <summary>Lo que pasó</summary>
          <ol>
            {historial.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ol>
        </details>
        <BotonReglas />
        {saliendo ? (
          <span className="confirmar-salida">
            ¿Dejar el partido? Cuenta como perdido.
            <button className="enlace" onClick={abandonar}>
              Sí, salir
            </button>
            <button className="enlace" onClick={() => setSaliendo(false)}>
              Seguir jugando
            </button>
          </span>
        ) : (
          <button className="enlace" onClick={() => setSaliendo(true)}>
            Salir
          </button>
        )}
      </footer>

      {declaraciones.length > 0 && (
        <section className="hoja" aria-label="Declarar envido" ref={enfocarEnvido}>
          <h2>Tu envido</h2>
          <div className="cartas-envido" aria-hidden="true">
            {v.misCartasIniciales.map((c) => (
              <Naipe key={idCarta(c)} carta={c} ancho={56} decorativo />
            ))}
          </div>
          <p>
            Tenés <strong>{misPuntosEnvido}</strong>.
            {declaroElRival && (
              <>
                {' '}
                {apodo} dijo{' '}
                <strong>{declaroElRival.tipo === 'puntos' ? declaroElRival.puntos : 'son buenas'}</strong>
                {declaroElRival.tipo === 'puntos' && !alcanzaMiEnvido ? ': no le ganás, decí "Son buenas".' : '.'}
              </>
            )}{' '}
            Elegí qué decir:
          </p>
          <div className="numeros">
            {declaraciones.map((a) => {
              const sugerido =
                a.tipo === 'declararEnvido' ? a.puntos === misPuntosEnvido : !alcanzaMiEnvido;
              return (
                <button
                  key={a.tipo === 'declararEnvido' ? a.puntos : 'sonBuenas'}
                  className={`numero ${a.tipo === 'sonBuenas' ? 'son-buenas' : ''} ${sugerido ? 'sugerido' : ''}`}
                  onClick={() => aplicar(YO, a)}
                >
                  {etiquetaAccion(partido, a)}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {eligiendoVerso && opcionesVerso.length > 0 && (
        <section
          className="hoja"
          aria-label="Decir un verso"
          ref={enfocarPrimero}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setEligiendoVerso(false);
          }}
        >
          <h2>Decir un verso</h2>
          <p className="nota">El verso termina en el canto: decirlo es cantar.</p>
          <div className="versos">
            {opcionesVerso.map(({ accion, verso }) => (
              <button
                key={`${verso.id}-${accion.tipo === 'jugarCarta' ? idCarta(accion.carta) : accion.tipo}`}
                className="verso"
                onClick={() => {
                  locutor.current.marcarVerso(verso.id);
                  aplicar(YO, accion, { quien: YO, archivo: verso.archivo, texto: verso.texto });
                }}
              >
                <span className="canto">{accion.tipo === 'jugarCarta' ? `Jugar ${etiquetaAccion(partido, accion)}` : etiquetaAccion(partido, accion)}</span>
                <span className="texto">{verso.texto}</span>
              </button>
            ))}
          </div>
          <button className="boton" onClick={() => setEligiendoVerso(false)}>
            Mejor no
          </button>
        </section>
      )}

      {mostrarRevelacion && (
        <Revelacion v={v} apodo={apodo} reverso={reverso} onListo={() => setRevelada(v.numeroDeMano)} />
      )}

      {eligiendoFrase && (
        <section className="hoja" aria-label="Frases rápidas" onKeyDown={(e) => e.key === 'Escape' && setEligiendoFrase(false)}>
          <h2>Decile algo</h2>
          <div className="frases-rapidas">
            {FRASES_RAPIDAS.map((texto) => (
              <button
                key={texto}
                className="boton"
                onClick={() => {
                  canal.current?.enviar({ tipo: 'frase', texto });
                  setGlobo({ quien: YO, texto, clave: Date.now() });
                  setEligiendoFrase(false);
                }}
              >
                {texto}
              </button>
            ))}
          </div>
          <button className="enlace" onClick={() => setEligiendoFrase(false)}>
            Mejor no
          </button>
        </section>
      )}
      {online && revanchaDe && (
        <section className="hoja" aria-label="Revancha">
          <h2>{apodo} quiere la revancha</h2>
          <div className="botones-hoja">
            <button className="boton principal" onClick={() => online.aceptarRevancha(revanchaDe)}>
              ¡Dale, revancha!
            </button>
            <button className="enlace" onClick={() => setRevanchaDe(null)}>
              No, gracias
            </button>
          </div>
        </section>
      )}
      {online && (rivalSeFue || (v.fase === 'partidoTerminado' && !v.resumen)) && (
        <section className="hoja resumen" aria-label="Fin del partido">
          <h2>{rivalSeFue || v.ganadorPartido === YO ? '¡Ganaste el partido!' : 'Perdiste el partido'}</h2>
          <p>
            {rivalSeFue
              ? `${apodo} se fue de la partida.`
              : v.ganadorPartido === YO
                ? `${apodo} no volvió a la mesa: abandonó.`
                : 'No volviste a la mesa a tiempo: el partido se dio por abandonado.'}
          </p>
          <div className="botones-hoja">
            <button className="boton principal" onClick={onSalir}>
              Volver
            </button>
          </div>
        </section>
      )}
      {(v.fase === 'manoTerminada' || v.fase === 'partidoTerminado') && !mostrarRevelacion ? (
        <Resumen
          v={v}
          pensamientos={pensamientos.current}
          puedeMostrar={v.acciones.some((a) => a.tipo === 'mostrarCartas')}
          onMostrar={() => aplicar(YO, { tipo: 'mostrarCartas' })}
          onRepartir={repartir}
          onSalir={onSalir}
          onAbandonar={abandonar}
          apodo={apodo}
          onRevancha={online && canal.current ? () => online.pedirRevancha(canal.current!.enviar) : undefined}
        />
      ) : null}
    </main>
  );
}

/** El mazo junto a quien es mano, para ver de un vistazo quién juega primero. */
function Mazo({ reverso, texto }: { reverso: IdReverso; texto: string }) {
  return (
    <div className="mazo-mano" role="img" aria-label={texto}>
      <div className="pila">
        {[0, 1, 2].map((i) => (
          <Reverso key={i} id={reverso} ancho={30} />
        ))}
      </div>
      <span aria-hidden="true">Mano</span>
    </div>
  );
}

/** Cuánto tarda una carta en viajar de la mano al paño (segundos). */
const DURACION_VUELO = 0.4;

/** Desde dónde salió cada carta (su rectángulo en pantalla), para que vuele hasta el paño. */
const origenes = new Map<string, DOMRect>();
function anotarOrigen(id: string, el: Element | null): void {
  if (el) origenes.set(id, el.getBoundingClientRect());
}

/** Cada carta cae apenas torcida sobre el paño (de -3 a 3 grados), siempre igual para la misma carta. */
function inclinacion(carta: Carta): number {
  return ((carta.numero * 7 + carta.palo.charCodeAt(0) + carta.palo.length * 3) % 7) - 3;
}

function Hueco({
  carta,
  gana,
  pierde,
  destello,
  reducir,
  columna,
  deRival = false,
  reverso,
}: {
  carta: Carta | null;
  gana: boolean;
  /** La ronda la ganó el otro: la carta se apaga un poco. */
  pierde: boolean;
  destello: boolean;
  reducir: boolean;
  /** 0, 1 o 2: el zoom crece hacia el centro para no salirse de la pantalla. */
  columna: number;
  /** La carta es del rival: sale de su mano boca abajo y se da vuelta en el aire. */
  deRival?: boolean;
  reverso: IdReverso;
}) {
  const vuelo = useRef<HTMLDivElement>(null);
  const primerDibujo = useRef(true);
  const id = carta ? idCarta(carta) : null;

  // La carta viaja desde la mano (o desde donde la soltaste) hasta su lugar en el paño. Si ya
  // estaba al abrir la mesa (por ejemplo, al volver a una sala online), no vuela.
  useLayoutEffect(() => {
    const esPrimerDibujo = primerDibujo.current;
    primerDibujo.current = false;
    const el = vuelo.current;
    if (esPrimerDibujo || !carta || !el) return;
    const giro = inclinacion(carta);
    if (reducir) return;
    const destino = el.getBoundingClientRect();
    const origen = origenes.get(id!) ?? (deRival ? document.querySelector('.mano-rival')?.getBoundingClientRect() : undefined);
    origenes.delete(id!);
    if (!origen || destino.width === 0) {
      void animate(el, { opacity: [0, 1], y: [24, 0] }, { duration: 0.3 });
      return;
    }
    const dx = origen.left + origen.width / 2 - (destino.left + destino.width / 2);
    const dy = origen.top + origen.height / 2 - (destino.top + destino.height / 2);
    // Tu carta sale con su tamaño de la mano; la del rival, chica desde su lado de la mesa.
    const escala = deRival ? 0.7 : Math.min(2, Math.max(0.5, origen.width / destino.width));
    void animate(
      el,
      {
        x: [dx, 0],
        y: [dy, 0],
        scale: [escala, 1.06, 1], // un mínimo rebote al apoyarse
        rotate: [deRival ? -14 : 10, giro],
        rotateY: [deRival ? 180 : 0, 0],
      },
      { duration: DURACION_VUELO, ease: [0.22, 0.8, 0.3, 1], scale: { duration: DURACION_VUELO, times: [0, 0.8, 1] } },
    );
    // Solo cuando aparece una carta nueva en este lugar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return carta ? (
    // La carta llega volando al paño (nivel 1) y la ganadora destella (nivel 2).
    <motion.div
      className={`hueco ${gana ? 'gana' : ''} ${pierde ? 'pierde' : ''} ${destello ? 'destello' : ''}`}
      animate={{ scale: destello ? [1, 1.12, 1] : 1 }}
      transition={{ type: 'spring', duration: reducir ? 0 : 0.4, bounce: 0.2 }}
      // Zoom para ver bien la carta: mouse encima o dedo apoyado.
      whileHover={{ scale: 2.1, zIndex: 8 }}
      whileTap={{ scale: 2.1, zIndex: 8 }}
      style={{ originX: columna === 0 ? 0 : columna === 2 ? 1 : 0.5 }}
    >
      <div className="vuelo" ref={vuelo} style={{ transform: `rotate(${inclinacion(carta)}deg)` }}>
        <div className="cara">
          <Naipe carta={carta} ancho={88} />
        </div>
        {deRival && (
          <div className="dorso" aria-hidden="true">
            <Reverso id={reverso} ancho={88} />
          </div>
        )}
      </div>
    </motion.div>
  ) : (
    <div className="hueco vacio" />
  );
}

function Resumen({
  v,
  pensamientos,
  puedeMostrar,
  onMostrar,
  onRepartir,
  onSalir,
  onAbandonar,
  apodo,
  onRevancha,
}: {
  v: VistaJugador;
  pensamientos: string[];
  puedeMostrar: boolean;
  onMostrar: () => void;
  onRepartir: () => void;
  onSalir: () => void;
  onAbandonar: () => void;
  apodo: string;
  /** Online: al terminar el partido, ofrecer la revancha. */
  onRevancha?: () => void;
}) {
  // Al abrirse, el foco va a la hoja para que teclado y lector de pantalla se enteren.
  const enfocar = useCallback((el: HTMLElement | null) => el?.focus(), []);
  if (!v.resumen) return null;
  const terminoPartido = v.fase === 'partidoTerminado';
  // Se cerró un chico pero el partido sigue (al mejor de tres): se dice claro y se puede dejar.
  const terminoChico = !terminoPartido && v.resumen.chicoGanadoPor !== null;
  const numeroChico = v.chicos[0] + v.chicos[1] + 1;
  const titulo = terminoPartido
    ? v.ganadorPartido === YO
      ? '¡Ganaste el partido!'
      : `Ganó ${apodo}`
    : terminoChico
      ? v.resumen.chicoGanadoPor === YO
        ? '¡Ganaste el chico!'
        : `${apodo} ganó el chico`
      : 'Resumen de la mano';
  return (
    <section className="hoja resumen" aria-label="Resumen de la mano" tabIndex={-1} ref={enfocar}>
      <h2>{titulo}</h2>
      {terminoChico && (
        <p className="aviso-chico">
          Chicos: Vos {v.chicos[YO]}, {apodo} {v.chicos[RIVAL]}. El partido es al mejor de tres: lo gana el primero
          que se lleva dos chicos.
        </p>
      )}
      <ul>
        {lineasDelResumen(v.resumen, apodo).map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
      {[RIVAL, YO].map((j) =>
        v.mostradas[j].length > 0 ? (
          <div key={j} className="mostradas">
            <span>{j === YO ? 'Mostraste' : `${apodo} mostró`}</span>
            <span className="cartas">
              {v.mostradas[j].map((c) => (
                <Naipe key={idCarta(c)} carta={c} ancho={52} />
              ))}
            </span>
          </div>
        ) : null,
      )}
      {pensamientos.length > 0 && (
        <details className="pensamientos">
          <summary>Qué pensó {apodo} en esta mano</summary>
          <ol>
            {pensamientos.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>
        </details>
      )}
      <div className="botones-hoja">
        <button className="boton principal" onClick={terminoPartido ? onSalir : onRepartir}>
          {terminoPartido ? 'Volver al menú' : terminoChico ? `Jugar el ${numeroChico === 2 ? 'segundo' : 'tercer'} chico` : 'Repartir'}
        </button>
        {terminoPartido && onRevancha && (
          <button className="boton" onClick={onRevancha}>
            Revancha
          </button>
        )}
        {puedeMostrar && (
          <button className="boton" onClick={onMostrar}>
            Mostrar cartas
          </button>
        )}
      </div>
      {terminoChico && (
        <p className="dejar-partido">
          <button className="enlace" onClick={onAbandonar}>
            Dejar el partido acá
          </button>{' '}
          (cuenta como perdido)
        </p>
      )}
    </section>
  );
}

function textoDeEstado(p: Partido, v: VistaJugador): string {
  if (v.fase === 'partidoTerminado') return 'Terminó el partido.';
  if (v.fase === 'manoTerminada') return 'Terminó la mano.';
  if (v.actua === RIVAL) return 'El rival está pensando…';
  const m = p.manoActual;
  switch (v.fase) {
    case 'jugando':
      return 'Te toca: jugá una carta o cantá.';
    case 'respondiendoTruco':
      return `El rival cantó ${['', 'truco', 'retruco', 'vale cuatro'][m.truco.pendiente!.nivel]}. ¿Qué respondés?`;
    case 'respondiendoEnvido':
      return `El rival cantó ${m.envido.cantos.map((x) => ({ envido: 'envido', realEnvido: 'real envido', faltaEnvido: 'falta envido' })[x]).join(' + ')}. ¿Qué respondés?`;
    case 'declarandoEnvido': {
      const delRival = m.envido.declaraciones[RIVAL];
      return delRival?.tipo === 'puntos' ? `El rival dijo ${delRival.puntos}. Te toca declarar.` : 'Envido querido: declarás vos primero.';
    }
    case 'respondiendoFlor':
      return `El rival cantó ${m.flor.nivel === 'flor' ? 'flor' : m.flor.nivel === 'contraflor' ? 'contraflor' : 'contraflor al resto'}. ¿Qué respondés?`;
    default:
      return '';
  }
}
