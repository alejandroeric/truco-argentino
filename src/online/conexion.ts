// Conexión con Supabase (Fase 5a). La URL y la clave publicable vienen del .env (VITE_...): están
// hechas para el navegador. Lo que protege los datos son las reglas RLS del servidor; la service
// role key nunca llega acá.
//
// El plan gratis de Supabase pausa el proyecto después de una semana sin uso. Si no responde, la
// app lo dice claro ("el servidor está dormido") y el juego contra la máquina sigue andando.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type EstadoServidor = 'sinConfigurar' | 'despierto' | 'dormido';

export type ResultadoEntrada =
  | { ok: true; idJugador: string }
  | { ok: false; motivo: 'sinConfigurar' | 'dormido' | 'anonimoApagado' | 'error'; detalle?: string };

const URL_SUPABASE: string | undefined = import.meta.env.VITE_SUPABASE_URL;
const CLAVE_PUBLICA: string | undefined = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

let cliente: SupabaseClient | null | undefined;

/** El cliente de Supabase, o null si el .env no tiene la configuración. */
export function supabase(): SupabaseClient | null {
  if (cliente === undefined) cliente = URL_SUPABASE && CLAVE_PUBLICA ? createClient(URL_SUPABASE, CLAVE_PUBLICA) : null;
  return cliente;
}

/**
 * ¿Responde el servidor? Consulta el estado del servicio de cuentas con un tiempo límite: un
 * proyecto pausado no responde (o responde con error), y eso es "dormido".
 */
export async function consultarServidor(
  config: { url?: string; clave?: string } = { url: URL_SUPABASE, clave: CLAVE_PUBLICA },
  pedir: typeof fetch = fetch,
  esperaMs = 8000,
): Promise<EstadoServidor> {
  const { url, clave } = config;
  if (!url || !clave) return 'sinConfigurar';
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), esperaMs);
  try {
    const r = await pedir(`${url}/auth/v1/health`, { headers: { apikey: clave }, signal: corte.signal });
    return r.ok ? 'despierto' : 'dormido';
  } catch {
    return 'dormido';
  } finally {
    clearTimeout(reloj);
  }
}

/** Lo mínimo que se usa del cliente de cuentas (así los tests pueden pasar uno falso). */
export interface ClienteCuentas {
  auth: {
    getSession(): Promise<{ data: { session: { user: { id: string } } | null } }>;
    signInAnonymously(): Promise<{ data: { user: { id: string } | null }; error: { code?: string; message: string } | null }>;
  };
}

/**
 * Entra sin registrarse: si ya había una sesión en este navegador la reusa; si no, crea un
 * jugador anónimo. Así tu amigo abre el link y juega, sin cuenta.
 */
export async function entrarSinRegistro(cli: ClienteCuentas | null = supabase() as ClienteCuentas | null): Promise<ResultadoEntrada> {
  if (!cli) return { ok: false, motivo: 'sinConfigurar' };
  try {
    const { data } = await cli.auth.getSession();
    if (data.session) return { ok: true, idJugador: data.session.user.id };
    const r = await cli.auth.signInAnonymously();
    if (r.error) {
      if (r.error.code === 'anonymous_provider_disabled') return { ok: false, motivo: 'anonimoApagado' };
      return { ok: false, motivo: 'error', detalle: r.error.message };
    }
    if (!r.data.user) return { ok: false, motivo: 'error', detalle: 'Supabase no devolvió el jugador' };
    return { ok: true, idJugador: r.data.user.id };
  } catch {
    return { ok: false, motivo: 'dormido' };
  }
}
