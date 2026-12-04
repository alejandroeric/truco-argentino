// Salas online (Fase 5c): crear una sala con código, entrar con el código o el link, y enterarse
// al instante de cada jugada (tiempo real de Supabase, que respeta las reglas RLS: cada uno recibe
// solo los cambios de SU vista). Toda jugada pasa por la función "partida" del servidor.
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { Accion, Config, VistaJugador } from '../motor';
import { supabase } from './conexion';
import type { IdRetrato } from '../arte/catalogo';

export interface Sala {
  partida: string;
  codigo: string;
  silla: 0 | 1;
}

export type Resultado<T> = { ok: true; valor: T } | { ok: false; error: string };

const CLAVE_SALA = 'truco.online.sala';

/** La sala en la que estabas, para retomarla si se cortó la conexión o cerraste la página. */
export function salaGuardada(): Sala | null {
  try {
    const s = globalThis.localStorage?.getItem(CLAVE_SALA);
    return s ? (JSON.parse(s) as Sala) : null;
  } catch {
    return null;
  }
}
export function guardarSala(s: Sala | null): void {
  if (s) globalThis.localStorage?.setItem(CLAVE_SALA, JSON.stringify(s));
  else globalThis.localStorage?.removeItem(CLAVE_SALA);
}

/** El link para invitar: abre el juego y entra directo a la sala. */
// (en GitHub Pages la app vive en una subcarpeta: BASE_URL la agrega)
export function linkDeSala(codigo: string, origen = `${globalThis.location?.origin ?? ''}${import.meta.env.BASE_URL.replace(/\/$/, '')}`): string {
  return `${origen}/?sala=${encodeURIComponent(codigo)}`;
}

/** Normaliza lo que escribe el amigo: mayúsculas, sin espacios. */
export function normalizarCodigo(texto: string): string {
  return texto.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 5);
}

async function llamar<T>(cli: SupabaseClient, pedido: object): Promise<Resultado<T>> {
  const { data, error } = await cli.functions.invoke('partida', { body: pedido });
  if (error) {
    // El cuerpo del error trae el mensaje en castellano que arma la función.
    let mensaje = 'No se pudo hablar con el servidor';
    try {
      const cuerpo = await (error as { context?: Response }).context?.json();
      if (cuerpo?.error) mensaje = cuerpo.error;
    } catch {
      /* se queda el mensaje genérico */
    }
    return { ok: false, error: mensaje };
  }
  return { ok: true, valor: data as T };
}

export async function crearSala(config: Config, cli = supabase()): Promise<Resultado<Sala>> {
  if (!cli) return { ok: false, error: 'El online no está configurado' };
  const r = await llamar<{ partida: string }>(cli, { tipo: 'crear', config });
  if (!r.ok) return r;
  const { data } = await cli.from('partidas').select('codigo').eq('id', r.valor.partida).single();
  if (!data) return { ok: false, error: 'No se encontró la sala recién creada' };
  return { ok: true, valor: { partida: r.valor.partida, codigo: data.codigo, silla: 0 } };
}

export async function unirseConCodigo(codigo: string, cli = supabase()): Promise<Resultado<Sala>> {
  if (!cli) return { ok: false, error: 'El online no está configurado' };
  const limpio = normalizarCodigo(codigo);
  const { data: partida } = await cli.rpc('buscar_sala', { p_codigo: limpio });
  if (!partida) return { ok: false, error: 'No hay ninguna sala esperando con ese código' };
  const r = await llamar<{ partida: string; silla: 0 | 1 }>(cli, { tipo: 'unirse', partida });
  if (!r.ok) return r;
  return { ok: true, valor: { partida: r.valor.partida, codigo: limpio, silla: r.valor.silla } };
}

/** Lo que ves desde tu silla ahora (null si la partida todavía no empezó). */
export async function leerVista(partida: string, cli = supabase()): Promise<{ vista: VistaJugador; version: number } | null> {
  if (!cli) return null;
  const { data } = await cli.from('vistas').select('vista, version').eq('partida_id', partida).maybeSingle();
  return data ? { vista: data.vista as VistaJugador, version: data.version } : null;
}

export async function jugar(partida: string, accion: Accion, cli = supabase()): Promise<Resultado<VistaJugador>> {
  if (!cli) return { ok: false, error: 'El online no está configurado' };
  const r = await llamar<{ vista: VistaJugador }>(cli, { tipo: 'jugar', partida, accion });
  return r.ok ? { ok: true, valor: r.valor.vista } : r;
}

/**
 * Escucha tu vista en tiempo real: avisa cada vez que cambia (jugó el otro, empezó la partida).
 * Si la conexión se corta y vuelve, relee la vista del servidor para no perderse nada.
 * Devuelve la función para dejar de escuchar.
 */
export function escucharVista(
  partida: string,
  alCambiar: (vista: VistaJugador, version: number) => void,
  cli = supabase(),
): () => void {
  if (!cli) return () => {};
  let ultima = -1;
  const avisar = (vista: VistaJugador, version: number) => {
    if (version <= ultima) return;
    ultima = version;
    alCambiar(vista, version);
  };
  const releer = () => void leerVista(partida, cli).then((v) => v && avisar(v.vista, v.version));
  const canal: RealtimeChannel = cli
    .channel(`vista-${partida}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'vistas', filter: `partida_id=eq.${partida}` }, (cambio) => {
      const fila = cambio.new as { vista?: VistaJugador; version?: number };
      if (fila.vista && typeof fila.version === 'number') avisar(fila.vista, fila.version);
    })
    // También la partida: cuando el amigo se sienta cambia de "esperando" a "jugando", y ahí se
    // relee la vista (el primer aviso de la vista no siempre llega).
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'partidas', filter: `id=eq.${partida}` }, releer)
    .subscribe((estado) => {
      if (estado === 'SUBSCRIBED') releer();
    });
  globalThis.addEventListener?.('online', releer);
  globalThis.document?.addEventListener('visibilitychange', releer);
  return () => {
    globalThis.removeEventListener?.('online', releer);
    globalThis.document?.removeEventListener('visibilitychange', releer);
    void cli.removeChannel(canal);
  };
}

export interface PerfilEnSala {
  nombre: string;
  retrato: IdRetrato;
}

/** Te presentás en la sala: tu nombre y tu personaje, para que el otro te vea y te oiga. */
export async function presentarme(partida: string, nombre: string, retrato: IdRetrato, cli = supabase()): Promise<void> {
  await cli?.rpc('presentarme', { p_partida: partida, p_nombre: nombre, p_retrato: retrato });
}

/** Quién es el rival (null si todavía no se presentó). */
export async function leerRival(sala: Sala, cli = supabase()): Promise<PerfilEnSala | null> {
  if (!cli) return null;
  const { data } = await cli.from('partidas').select('perfil0, perfil1').eq('id', sala.partida).maybeSingle();
  return ((sala.silla === 0 ? data?.perfil1 : data?.perfil0) as PerfilEnSala | null) ?? null;
}

/**
 * El otro no juega hace 30 segundos: se le pide al servidor que juegue por él (se va al mazo).
 * El servidor mira su propio reloj; si todavía no pasó el plazo, devuelve cuánto falta.
 */
export async function reclamarTiempo(partida: string, cli = supabase()): Promise<{ ok: true } | { ok: false; faltanMs?: number }> {
  if (!cli) return { ok: false };
  const { error } = await cli.functions.invoke('partida', { body: { tipo: 'reclamar', partida } });
  if (!error) return { ok: true };
  const cuerpo = await (error as { context?: Response }).context?.json().catch(() => null);
  return { ok: false, faltanMs: cuerpo?.faltanMs };
}

/** Mensajes que van de un jugador al otro sin pasar por el motor (no cambian la partida). */
export type MensajeSala =
  | { tipo: 'frase'; texto: string }
  | { tipo: 'verso'; archivo: string; texto: string }
  | { tipo: 'revancha'; codigo: string }
  /** Me fui de la partida (con "Salir"): el otro gana y se entera al instante. */
  | { tipo: 'meVoy' };

/** Frases rápidas predefinidas (sin chat libre, así no hace falta moderar). */
export const FRASES_RAPIDAS = [
  '¡Bien jugado!',
  '¡Qué suerte!',
  '¡Uy, me mataste!',
  'Pensalo tranquilo',
  '¡Dale que va!',
  '¡Otra!',
] as const;

/**
 * Canal de mensajes de la sala (tiempo real de Supabase, "broadcast": no se guarda nada). Solo
 * se aceptan frases de la lista, versos con forma de verso y códigos de sala válidos.
 */
export function canalDeSala(
  partida: string,
  alRecibir: (m: MensajeSala) => void,
  /** Cuántos están conectados a la sala ahora (vos incluido): si baja a 1, el otro se desconectó. */
  alCambiarConectados?: (n: number) => void,
  cli = supabase(),
): { enviar: (m: MensajeSala) => void; cerrar: () => void } {
  if (!cli) return { enviar: () => {}, cerrar: () => {} };
  const canal = cli.channel(`sala-${partida}`, { config: { broadcast: { self: false } } });
  canal.on('presence', { event: 'sync' }, () => alCambiarConectados?.(Object.keys(canal.presenceState()).length));
  canal
    .on('broadcast', { event: 'mensaje' }, ({ payload }) => {
      const m = payload as MensajeSala;
      if (m?.tipo === 'frase' && (FRASES_RAPIDAS as readonly string[]).includes(m.texto)) alRecibir(m);
      else if (m?.tipo === 'verso' && /^verso-[a-z]+(-ella)?$/.test(m.archivo) && typeof m.texto === 'string' && m.texto.length < 300) alRecibir(m);
      else if (m?.tipo === 'revancha' && /^[2-9A-HJKMNP-Z]{5}$/.test(m.codigo)) alRecibir(m);
      else if (m?.tipo === 'meVoy') alRecibir(m);
    })
    .subscribe((estado) => {
      // Presencia: cada uno se anuncia en la sala; si se cae la conexión, el otro lo ve.
      if (estado === 'SUBSCRIBED') void canal.track({ en: Date.now() });
    });
  return {
    enviar: (m) => void canal.send({ type: 'broadcast', event: 'mensaje', payload: m }),
    cerrar: () => void cli.removeChannel(canal),
  };
}

/** Te vas de la partida: el servidor la termina y gana el otro (si nadie se había sentado, se cierra). */
export async function abandonarSala(partida: string, cli = supabase()): Promise<void> {
  await cli?.functions.invoke('partida', { body: { tipo: 'abandonar', partida } });
}

/**
 * El otro está desconectado y el juego pausado: pasado 1 minuto y medio sin ninguna jugada, se
 * le pide al servidor la victoria por ausencia. Si todavía no pasó, devuelve cuánto falta.
 */
export async function reclamarAusencia(partida: string, cli = supabase()): Promise<{ ok: true } | { ok: false; faltanMs?: number }> {
  if (!cli) return { ok: false };
  const { error } = await cli.functions.invoke('partida', { body: { tipo: 'ausencia', partida } });
  if (!error) return { ok: true };
  const cuerpo = await (error as { context?: Response }).context?.json().catch(() => null);
  return { ok: false, faltanMs: cuerpo?.faltanMs };
}
