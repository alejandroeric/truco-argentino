import { describe, expect, it } from 'vitest';
import { consultarServidor, entrarSinRegistro, type ClienteCuentas } from './conexion';

const respuesta = (ok: boolean): Response => ({ ok }) as Response;

describe('conexión con Supabase', () => {
  it('sin URL o sin clave, el online queda "sin configurar"', async () => {
    expect(await consultarServidor({ clave: 'x' })).toBe('sinConfigurar');
    expect(await consultarServidor({ url: 'https://x.supabase.co' })).toBe('sinConfigurar');
  });

  it('si responde bien está despierto; si falla o no contesta a tiempo, dormido', async () => {
    expect(await consultarServidor({ url: 'https://x', clave: 'k' }, async () => respuesta(true))).toBe('despierto');
    expect(await consultarServidor({ url: 'https://x', clave: 'k' }, async () => respuesta(false))).toBe('dormido');
    expect(await consultarServidor({ url: 'https://x', clave: 'k' }, async () => { throw new Error('red'); })).toBe('dormido');
    const nunca: typeof fetch = (_u, init) =>
      new Promise((_ok, mal) => init?.signal?.addEventListener('abort', () => mal(new Error('cortado'))));
    expect(await consultarServidor({ url: 'https://x', clave: 'k' }, nunca, 20)).toBe('dormido');
  });

  function falso(sesion: string | null, alEntrar: Awaited<ReturnType<ClienteCuentas['auth']['signInAnonymously']>>): ClienteCuentas {
    return {
      auth: {
        getSession: async () => ({ data: { session: sesion ? { user: { id: sesion } } : null } }),
        signInAnonymously: async () => alEntrar,
      },
    };
  }

  it('entra sin registro: reusa la sesión del navegador o crea un jugador anónimo', async () => {
    expect(await entrarSinRegistro(falso('ya-estaba', { data: { user: null }, error: null }))).toEqual({ ok: true, idJugador: 'ya-estaba' });
    expect(await entrarSinRegistro(falso(null, { data: { user: { id: 'nuevo' } }, error: null }))).toEqual({ ok: true, idJugador: 'nuevo' });
  });

  it('distingue "la entrada sin registro está apagada" de otros errores', async () => {
    const apagado = falso(null, { data: { user: null }, error: { code: 'anonymous_provider_disabled', message: 'disabled' } });
    expect(await entrarSinRegistro(apagado)).toEqual({ ok: false, motivo: 'anonimoApagado' });
    expect(await entrarSinRegistro(null)).toEqual({ ok: false, motivo: 'sinConfigurar' });
  });
});
