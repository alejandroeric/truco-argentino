import { describe, expect, it } from 'vitest';
import { ANCHOS_RETRATO, ANCHOS_REVERSO, RETRATOS, REVERSOS, urlRetrato } from '../arte/catalogo';
import { elegirRival } from '../arte/rival';
import { rngDesdeNumero } from '../motor';
import {
  CLAVE,
  DATOS_VACIOS,
  borrarPerfil,
  cargar,
  crearPerfil,
  guardar,
  registrarResultado,
  totales,
  validarNombre,
  type Almacenamiento,
  nuevoId,
} from './almacen';

function memoria(inicial: Record<string, string> = {}): Almacenamiento & { datos: Record<string, string> } {
  const datos = { ...inicial };
  return { datos, leer: (k) => datos[k] ?? null, escribir: (k, v) => void (datos[k] = v) };
}

const nuevo = { nombre: 'Eric', retrato: 'tanguero' as const, reverso: 'reverso3' as const };

describe('perfil local', () => {
  it('sin datos guardados empieza vacío y sin aviso', () => {
    expect(cargar(memoria())).toEqual({ datos: DATOS_VACIOS, aviso: null });
  });

  it('crear, guardar y volver a leer un jugador', () => {
    const alm = memoria();
    const datos = crearPerfil(DATOS_VACIOS, nuevo, 'id-1', new Date('2026-11-27T10:00:00Z'));
    expect(guardar(alm, datos)).toEqual({ ok: true });
    const { datos: leidos } = cargar(alm);
    expect(leidos.perfiles).toHaveLength(1);
    expect(leidos.perfiles[0]!.nombre).toBe('Eric');
    expect(leidos.ultimoPerfil).toBe('id-1');
  });

  it('valida el nombre: vacío, largo y repetido (sin importar mayúsculas)', () => {
    const datos = crearPerfil(DATOS_VACIOS, nuevo, 'id-1');
    expect(validarNombre(datos, '   ')).toBe('vacio');
    expect(validarNombre(datos, 'x'.repeat(21))).toBe('largo');
    expect(validarNombre(datos, 'ERIC')).toBe('repetido');
    expect(validarNombre(datos, 'Valen')).toBeNull();
    expect(() => crearPerfil(datos, nuevo, 'id-2')).toThrow();
  });

  it('registra partidos ganados y perdidos por dificultad', () => {
    let datos = crearPerfil(DATOS_VACIOS, nuevo, 'id-1');
    datos = registrarResultado(datos, 'id-1', 'taita', true);
    datos = registrarResultado(datos, 'id-1', 'taita', false);
    datos = registrarResultado(datos, 'id-1', 'canchero', true);
    const p = datos.perfiles[0]!;
    expect(p.estadisticas.taita).toEqual({ ganados: 1, perdidos: 1 });
    expect(totales(p)).toEqual({ ganados: 2, perdidos: 1 });
  });

  it('borrar un jugador lo saca y olvida que era el último', () => {
    const datos = borrarPerfil(crearPerfil(DATOS_VACIOS, nuevo, 'id-1'), 'id-1');
    expect(datos.perfiles).toEqual([]);
    expect(datos.ultimoPerfil).toBeNull();
  });

  it('un jugador guardado con un reverso que ya no existe pasa al primero disponible, sin perder nada', () => {
    const viejo = crearPerfil(DATOS_VACIOS, nuevo, 'id-1');
    const alm = memoria({ [CLAVE]: JSON.stringify({ ...viejo, perfiles: [{ ...viejo.perfiles[0], reverso: 'filete' }] }) });
    const { datos, aviso } = cargar(alm);
    expect(aviso).toBeNull();
    expect(datos.perfiles[0]!.nombre).toBe('Eric');
    expect(datos.perfiles[0]!.reverso).toBe(REVERSOS[0]!.id);
  });

  it('datos dañados: guarda un backup y empieza de cero con un aviso', () => {
    const alm = memoria({ [CLAVE]: '{esto no es json' });
    const { datos, aviso } = cargar(alm, new Date('2026-11-27T10:00:00Z'));
    expect(datos).toEqual(DATOS_VACIOS);
    expect(aviso).not.toBeNull();
    expect(alm.datos[`${CLAVE}.respaldo-2026-11-27T10:00:00.000Z`]).toBe('{esto no es json');
  });

  it('si el almacenamiento está lleno, avisa en lugar de romperse', () => {
    const lleno: Almacenamiento = {
      leer: () => null,
      escribir: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const r = guardar(lleno, DATOS_VACIOS);
    expect(r.ok).toBe(false);
  });
});

describe('arte', () => {
  it('cada retrato tiene sus imágenes optimizadas', () => {
    const archivos = Object.keys(import.meta.glob('/public/arte/retratos/*.webp'));
    for (const r of RETRATOS) {
      for (const ancho of ANCHOS_RETRATO) expect(archivos).toContain(`/public${urlRetrato(r.id, ancho)}`);
    }
  });

  it('cada reverso tiene sus imágenes optimizadas', () => {
    const archivos = Object.keys(import.meta.glob('/public/arte/reversos/*.webp'));
    for (const r of REVERSOS) {
      for (const ancho of ANCHOS_REVERSO) expect(archivos).toContain(`/public/arte/reversos/${r.id}-${ancho}.webp`);
    }
  });

  it('el rival nunca tiene la cara del jugador, y salen todas las caras y estilos', () => {
    const caras = new Set<string>();
    const estilos = new Set<string>();
    let rng = rngDesdeNumero(1);
    for (let i = 0; i < 400; i++) {
      const [rival, siguiente] = elegirRival('tanguero', rng);
      rng = siguiente;
      expect(rival.retrato).not.toBe('tanguero');
      caras.add(rival.retrato);
      estilos.add(rival.personalidad);
    }
    expect(caras.size).toBe(RETRATOS.length - 1);
    expect(estilos.size).toBe(4);
  });
});

describe('ajustes de efectos', () => {
  it('arrancan prendidos, se guardan y se leen; si están dañados vuelven a los iniciales', async () => {
    const { AJUSTES_INICIALES, CLAVE_AJUSTES, cargarAjustes, guardarAjustes } = await import('./ajustes');
    const alm = memoria();
    expect(cargarAjustes(alm)).toEqual(AJUSTES_INICIALES);
    guardarAjustes(alm, { ...AJUSTES_INICIALES, vibrar: false });
    expect(cargarAjustes(alm).vibrar).toBe(false);
    alm.escribir(CLAVE_AJUSTES, 'basura');
    expect(cargarAjustes(alm)).toEqual(AJUSTES_INICIALES);
  });
});

describe('ajustes de sonido (versión 2)', () => {
  it('los ajustes de la versión 1 se migran sin perder nada y dejan un backup', async () => {
    const { CLAVE_AJUSTES, cargarAjustes } = await import('./ajustes');
    const viejo = JSON.stringify({ version: 1, sacudir: false, vibrar: true, destellos: false });
    const alm = memoria({ [CLAVE_AJUSTES]: viejo });
    const a = cargarAjustes(alm);
    expect(a.version).toBe(2);
    expect(a.sacudir).toBe(false);
    expect(a.destellos).toBe(false);
    expect(a.ambiente).toBe(false); // el ambiente arranca apagado
    expect(a.volumen.efectos).toBeGreaterThan(0);
    expect(alm.datos[`${CLAVE_AJUSTES}.respaldo-v1`]).toBe(viejo);
  });

  it('un volumen fuera de rango se corrige', async () => {
    const { CLAVE_AJUSTES, cargarAjustes } = await import('./ajustes');
    const alm = memoria({ [CLAVE_AJUSTES]: JSON.stringify({ version: 2, volumen: { efectos: 7, voces: -1, ambiente: 'x' } }) });
    const a = cargarAjustes(alm);
    expect(a.volumen).toEqual({ efectos: 1, voces: 0, ambiente: 0.35 });
  });
});

describe('identificador del jugador', () => {
  it('funciona sin crypto.randomUUID (celular por la red de casa) y tiene forma de UUID', () => {
    const sinUuid = { getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto) };
    const id = nuevoId(sinUuid);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(nuevoId(sinUuid)).not.toBe(id);
  });
});

