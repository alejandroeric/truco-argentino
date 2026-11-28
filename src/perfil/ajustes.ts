// Ajustes de efectos de este celular (DISENO.md 9). "Reducir movimiento" se toma del sistema.
import type { Almacenamiento } from './almacen';

export const CLAVE_AJUSTES = 'truco.ajustes';

export interface AjustesEfectos {
  version: 1;
  /** Sacudir la mesa en las jugadas grandes (niveles 3 y 4). */
  sacudir: boolean;
  /** Vibrar el celular en las jugadas grandes. */
  vibrar: boolean;
  /** Destellos al ganar una ronda (máximo 3 por segundo). */
  destellos: boolean;
}

export const AJUSTES_INICIALES: AjustesEfectos = { version: 1, sacudir: true, vibrar: true, destellos: true };

export function cargarAjustes(alm: Almacenamiento): AjustesEfectos {
  try {
    const crudo = alm.leer(CLAVE_AJUSTES);
    if (!crudo) return { ...AJUSTES_INICIALES };
    const leido = JSON.parse(crudo) as Partial<AjustesEfectos>;
    if (leido.version !== 1) return { ...AJUSTES_INICIALES };
    return {
      version: 1,
      sacudir: leido.sacudir ?? true,
      vibrar: leido.vibrar ?? true,
      destellos: leido.destellos ?? true,
    };
  } catch {
    return { ...AJUSTES_INICIALES };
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
