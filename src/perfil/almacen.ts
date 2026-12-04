// Perfiles de jugador guardados en el celular (Fase 3). En la Fase 5 se pasan a una cuenta.
// Los datos tienen versión: si la estructura cambia, se migran sin perder nada y antes se guarda
// un backup del contenido anterior.
import type { Dificultad } from '../ia/tipos';
import type { IdRetrato, IdReverso } from '../arte/catalogo';
import { RETRATOS, REVERSOS } from '../arte/catalogo';

export const VERSION_DATOS = 1;
export const CLAVE = 'truco.datos';
export const LARGO_MAXIMO_NOMBRE = 20;

export interface Resultados {
  ganados: number;
  perdidos: number;
}

export interface Perfil {
  id: string;
  nombre: string;
  retrato: IdRetrato;
  reverso: IdReverso;
  /** Fecha de creación en formato ISO. */
  creado: string;
  estadisticas: Record<Dificultad, Resultados>;
  /** Fase 5e: si está guardado en la nube, con qué cuenta (mail) y su id en Supabase. */
  cuenta?: { email: string; usuario: string };
}

export interface Datos {
  version: typeof VERSION_DATOS;
  perfiles: Perfil[];
  ultimoPerfil: string | null;
}

/** Dónde se guarda. En el navegador es localStorage; en los tests, memoria. */
export interface Almacenamiento {
  leer(clave: string): string | null;
  escribir(clave: string, valor: string): void;
}

export const DATOS_VACIOS: Datos = { version: VERSION_DATOS, perfiles: [], ultimoPerfil: null };

function estadisticasVacias(): Record<Dificultad, Resultados> {
  return {
    dominguero: { ganados: 0, perdidos: 0 },
    canchero: { ganados: 0, perdidos: 0 },
    taita: { ganados: 0, perdidos: 0 },
  };
}

function esPerfilValido(p: unknown): p is Perfil {
  if (typeof p !== 'object' || p === null) return false;
  const x = p as Partial<Perfil>;
  return (
    typeof x.id === 'string' &&
    typeof x.nombre === 'string' &&
    RETRATOS.some((r) => r.id === x.retrato) &&
    typeof x.estadisticas === 'object' &&
    x.estadisticas !== null
  );
}

/**
 * Lee los datos guardados. Si no se pueden leer (dañados o de una versión desconocida), guarda el
 * contenido original en un backup y empieza de cero, así nunca se pierde nada sin aviso.
 */
export function cargar(alm: Almacenamiento, ahora = new Date()): { datos: Datos; aviso: string | null } {
  const crudo = alm.leer(CLAVE);
  if (crudo === null) return { datos: structuredClone(DATOS_VACIOS), aviso: null };
  try {
    const leido = JSON.parse(crudo) as Partial<Datos>;
    if (leido.version !== VERSION_DATOS || !Array.isArray(leido.perfiles)) throw new Error('versión desconocida');
    const perfiles = leido.perfiles.filter(esPerfilValido).map((p) => ({
      ...p,
      // Si falta un reverso (o ya no existe), se usa el primero disponible.
      reverso: REVERSOS.some((r) => r.id === p.reverso) ? p.reverso : REVERSOS[0]!.id,
      estadisticas: { ...estadisticasVacias(), ...p.estadisticas },
    }));
    const ultimo = perfiles.some((p) => p.id === leido.ultimoPerfil) ? (leido.ultimoPerfil ?? null) : null;
    return { datos: { version: VERSION_DATOS, perfiles, ultimoPerfil: ultimo }, aviso: null };
  } catch {
    const respaldo = `${CLAVE}.respaldo-${ahora.toISOString()}`;
    try {
      alm.escribir(respaldo, crudo);
    } catch {
      // Si ni el backup entra, igual seguimos: el original queda en su lugar hasta el próximo guardado.
    }
    return {
      datos: structuredClone(DATOS_VACIOS),
      aviso: 'No se pudieron leer los jugadores guardados. Hicimos una copia de seguridad y empezamos de cero.',
    };
  }
}

export function guardar(alm: Almacenamiento, datos: Datos): { ok: true } | { ok: false; error: string } {
  try {
    alm.escribir(CLAVE, JSON.stringify(datos));
    return { ok: true };
  } catch {
    return { ok: false, error: 'No se pudo guardar en este celular. Revisá que tenga espacio libre.' };
  }
}

export type ErrorNombre = 'vacio' | 'largo' | 'repetido';

export function validarNombre(datos: Datos, nombre: string): ErrorNombre | null {
  const limpio = nombre.trim();
  if (limpio.length === 0) return 'vacio';
  if (limpio.length > LARGO_MAXIMO_NOMBRE) return 'largo';
  if (datos.perfiles.some((p) => p.nombre.toLocaleLowerCase('es-AR') === limpio.toLocaleLowerCase('es-AR'))) return 'repetido';
  return null;
}

export const MENSAJE_NOMBRE: Record<ErrorNombre, string> = {
  vacio: 'Escribí un nombre para tu jugador.',
  largo: `El nombre puede tener hasta ${LARGO_MAXIMO_NOMBRE} letras.`,
  repetido: 'Ya hay un jugador con ese nombre en este celular.',
};

/**
 * Un identificador único para un jugador nuevo. `crypto.randomUUID` solo existe en páginas
 * "seguras" (https o localhost): en el celular, abriendo la app por la red de casa
 * (http://192.168...), no está y crear el jugador fallaba. `getRandomValues` sí está siempre.
 */
export function nuevoId(cripto: Pick<Crypto, 'getRandomValues'> & { randomUUID?: () => string } = globalThis.crypto): string {
  if (typeof cripto.randomUUID === 'function') return cripto.randomUUID();
  const b = cripto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40; // versión 4
  b[8] = (b[8]! & 0x3f) | 0x80; // variante
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function crearPerfil(
  datos: Datos,
  nuevo: { nombre: string; retrato: IdRetrato; reverso: IdReverso },
  id: string,
  ahora = new Date(),
): Datos {
  const error = validarNombre(datos, nuevo.nombre);
  if (error) throw new Error(MENSAJE_NOMBRE[error]);
  const perfil: Perfil = {
    id,
    nombre: nuevo.nombre.trim(),
    retrato: nuevo.retrato,
    reverso: nuevo.reverso,
    creado: ahora.toISOString(),
    estadisticas: estadisticasVacias(),
  };
  return { ...datos, perfiles: [...datos.perfiles, perfil], ultimoPerfil: id };
}

export function actualizarPerfil(datos: Datos, id: string, cambios: Partial<Pick<Perfil, 'retrato' | 'reverso'>>): Datos {
  return { ...datos, perfiles: datos.perfiles.map((p) => (p.id === id ? { ...p, ...cambios } : p)) };
}

export function elegirPerfil(datos: Datos, id: string): Datos {
  return { ...datos, ultimoPerfil: id };
}

export function borrarPerfil(datos: Datos, id: string): Datos {
  return {
    ...datos,
    perfiles: datos.perfiles.filter((p) => p.id !== id),
    ultimoPerfil: datos.ultimoPerfil === id ? null : datos.ultimoPerfil,
  };
}

export function registrarResultado(datos: Datos, id: string, dificultad: Dificultad, gano: boolean): Datos {
  return {
    ...datos,
    perfiles: datos.perfiles.map((p) => {
      if (p.id !== id) return p;
      const r = p.estadisticas[dificultad];
      return {
        ...p,
        estadisticas: {
          ...p.estadisticas,
          [dificultad]: gano ? { ...r, ganados: r.ganados + 1 } : { ...r, perdidos: r.perdidos + 1 },
        },
      };
    }),
  };
}

/** "1 ganado · 3 perdidos": respeta singular y plural. */
export function textoResultados(r: Resultados): string {
  const ganados = r.ganados === 1 ? '1 ganado' : `${r.ganados} ganados`;
  const perdidos = r.perdidos === 1 ? '1 perdido' : `${r.perdidos} perdidos`;
  return `${ganados} · ${perdidos}`;
}

export function totales(p: Perfil): Resultados {
  return Object.values(p.estadisticas).reduce(
    (t, r) => ({ ganados: t.ganados + r.ganados, perdidos: t.perdidos + r.perdidos }),
    { ganados: 0, perdidos: 0 },
  );
}

/** Almacenamiento del navegador. */
export const almacenamientoNavegador: Almacenamiento = {
  leer: (clave) => globalThis.localStorage?.getItem(clave) ?? null,
  escribir: (clave, valor) => globalThis.localStorage.setItem(clave, valor),
};
