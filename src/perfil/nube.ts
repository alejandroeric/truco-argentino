// Fase 5e: el jugador guardado en la nube (cuenta optativa). Acá solo hay cálculos, sin internet:
// qué se sube, cómo se valida lo que baja y cómo se mezclan las estadísticas de dos celulares.
import type { Dificultad } from '../ia/tipos';
import { RETRATOS, REVERSOS, type IdRetrato, type IdReverso } from '../arte/catalogo';
import { LARGO_MAXIMO_NOMBRE, type Datos, type Perfil, type Resultados } from './almacen';

/** Lo que se guarda en la nube: el jugador sin su id local. */
export interface PerfilNube {
  nombre: string;
  retrato: IdRetrato;
  reverso: IdReverso;
  creado: string;
  estadisticas: Record<Dificultad, Resultados>;
}

const DIFICULTADES: Dificultad[] = ['dominguero', 'canchero', 'taita'];

export function aNube(p: Perfil): PerfilNube {
  return { nombre: p.nombre, retrato: p.retrato, reverso: p.reverso, creado: p.creado, estadisticas: p.estadisticas };
}

const contador = (n: unknown): number => (typeof n === 'number' && Number.isInteger(n) && n >= 0 ? n : 0);

/** Valida lo que baja de la nube (si algo no cierra, se descarta o se corrige). */
export function desdeNube(x: unknown): PerfilNube | null {
  if (typeof x !== 'object' || x === null) return null;
  const n = x as Record<string, unknown>;
  if (typeof n.nombre !== 'string' || !n.nombre.trim()) return null;
  const retrato = RETRATOS.find((r) => r.id === n.retrato)?.id;
  if (!retrato) return null;
  const est = (typeof n.estadisticas === 'object' && n.estadisticas !== null ? n.estadisticas : {}) as Record<string, Partial<Resultados>>;
  return {
    nombre: n.nombre.trim().slice(0, LARGO_MAXIMO_NOMBRE),
    retrato,
    reverso: REVERSOS.find((r) => r.id === n.reverso)?.id ?? REVERSOS[0]!.id,
    creado: typeof n.creado === 'string' ? n.creado : new Date().toISOString(),
    estadisticas: Object.fromEntries(
      DIFICULTADES.map((d) => [d, { ganados: contador(est[d]?.ganados), perdidos: contador(est[d]?.perdidos) }]),
    ) as Record<Dificultad, Resultados>,
  };
}

/**
 * Mezcla las estadísticas de dos lugares (el celular y la nube): se queda con el número más alto
 * de cada contador. Así nunca se cuentan partidas de más, aunque se sincronice muchas veces.
 */
export function mezclarEstadisticas(a: Record<Dificultad, Resultados>, b: Record<Dificultad, Resultados>): Record<Dificultad, Resultados> {
  return Object.fromEntries(
    DIFICULTADES.map((d) => [
      d,
      { ganados: Math.max(a[d]?.ganados ?? 0, b[d]?.ganados ?? 0), perdidos: Math.max(a[d]?.perdidos ?? 0, b[d]?.perdidos ?? 0) },
    ]),
  ) as Record<Dificultad, Resultados>;
}

/** Vincula el jugador del celular con la cuenta; si la nube ya tenía uno, se mezclan las estadísticas. */
export function vincular(datos: Datos, id: string, cuenta: { email: string; usuario: string }, nube: PerfilNube | null): Datos {
  return {
    ...datos,
    perfiles: datos.perfiles.map((p) =>
      p.id === id ? { ...p, cuenta, estadisticas: nube ? mezclarEstadisticas(p.estadisticas, nube.estadisticas) : p.estadisticas } : p,
    ),
  };
}

/**
 * Entrar con la cuenta en un celular: si ya hay un jugador de esa cuenta, se actualiza; si no, se
 * agrega (si el nombre ya lo usa otro jugador del celular, se le suma "(nube)"). Queda elegido.
 */
export function incorporar(datos: Datos, nube: PerfilNube, cuenta: { email: string; usuario: string }, idNuevo: string): Datos {
  const existente = datos.perfiles.find((p) => p.cuenta?.usuario === cuenta.usuario);
  if (existente) {
    return {
      ...vincular(datos, existente.id, cuenta, nube),
      ultimoPerfil: existente.id,
    };
  }
  const usado = (nombre: string) => datos.perfiles.some((p) => p.nombre.toLowerCase() === nombre.toLowerCase());
  const nombre = usado(nube.nombre) ? `${nube.nombre.slice(0, LARGO_MAXIMO_NOMBRE - 7)} (nube)` : nube.nombre;
  const perfil: Perfil = { id: idNuevo, ...nube, nombre, cuenta };
  return { ...datos, perfiles: [...datos.perfiles, perfil], ultimoPerfil: idNuevo };
}

/** Salir de la cuenta: el jugador queda en el celular con sus estadísticas, pero ya no se sube. */
export function desvincular(datos: Datos, id: string): Datos {
  return { ...datos, perfiles: datos.perfiles.map((p) => (p.id === id ? { ...p, cuenta: undefined } : p)) };
}
