// Ajustes de este celular: efectos de la mesa (Fase 3) y sonido (Fase 4).
// "Reducir movimiento" se toma del sistema. Versión 2: suma los volúmenes. Al migrar desde la
// versión 1 se guarda un backup del contenido anterior (regla del CLAUDE.md).
import type { Almacenamiento } from './almacen';

export const CLAVE_AJUSTES = 'truco.ajustes';

export type Canal = 'efectos' | 'voces' | 'ambiente';

export interface AjustesEfectos {
  version: 2;
  /** Sacudir la mesa en las jugadas grandes (niveles 3 y 4). */
  sacudir: boolean;
  /** Vibrar el celular en las jugadas grandes. */
  vibrar: boolean;
  /** Destellos al ganar una ronda (máximo 3 por segundo). */
  destellos: boolean;
  /** Volumen de cada canal, de 0 a 1. */
  volumen: Record<Canal, number>;
  /** El murmullo del café arranca apagado (decisión de Eric). */
  ambiente: boolean;
}

export const AJUSTES_INICIALES: AjustesEfectos = {
  version: 2,
  sacudir: true,
  vibrar: true,
  destellos: true,
  volumen: { efectos: 0.8, voces: 0.9, ambiente: 0.35 },
  ambiente: false,
};

const entre0y1 = (x: unknown, defecto: number): number =>
  typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : defecto;

export function cargarAjustes(alm: Almacenamiento): AjustesEfectos {
  let crudo: string | null = null;
  try {
    crudo = alm.leer(CLAVE_AJUSTES);
    if (!crudo) return structuredClone(AJUSTES_INICIALES);
    const leido = JSON.parse(crudo) as Omit<Partial<AjustesEfectos>, 'version'> & { version?: number };
    if (leido.version !== 1 && leido.version !== 2) return structuredClone(AJUSTES_INICIALES);
    if (leido.version === 1) {
      // Migración 1 -> 2: se conservan los efectos y se suman los volúmenes iniciales.
      try {
        alm.escribir(`${CLAVE_AJUSTES}.respaldo-v1`, crudo);
      } catch {
        // Sin lugar para el backup: igual se migra en memoria y no se pierde nada de lo leído.
      }
    }
    const v = leido.volumen ?? AJUSTES_INICIALES.volumen;
    return {
      version: 2,
      sacudir: leido.sacudir ?? true,
      vibrar: leido.vibrar ?? true,
      destellos: leido.destellos ?? true,
      volumen: {
        efectos: entre0y1(v.efectos, AJUSTES_INICIALES.volumen.efectos),
        voces: entre0y1(v.voces, AJUSTES_INICIALES.volumen.voces),
        ambiente: entre0y1(v.ambiente, AJUSTES_INICIALES.volumen.ambiente),
      },
      ambiente: leido.ambiente ?? false,
    };
  } catch {
    return structuredClone(AJUSTES_INICIALES);
  }
}

export function guardarAjustes(alm: Almacenamiento, a: AjustesEfectos): boolean {
  try {
    alm.escribir(CLAVE_AJUSTES, JSON.stringify(a));
    return true;
  } catch {
    return false;
  }
}
