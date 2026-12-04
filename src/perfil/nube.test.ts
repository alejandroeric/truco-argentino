import { describe, expect, it } from 'vitest';
import { crearPerfil, DATOS_VACIOS, registrarResultado, type Datos } from './almacen';
import { aNube, desdeNube, desvincular, incorporar, mezclarEstadisticas, vincular } from './nube';

const CUENTA = { email: 'eric@ejemplo.com', usuario: 'u-1' };
function conJugador(nombre = 'Eric'): Datos {
  return crearPerfil(structuredClone(DATOS_VACIOS), { nombre, retrato: 'tanguero', reverso: REVERSOS0 }, 'p1');
}
const REVERSOS0 = 'reverso3' as const;

describe('jugador en la nube', () => {
  it('mezclar se queda con el más alto de cada contador (sincronizar dos veces no suma de más)', () => {
    const a = { dominguero: { ganados: 3, perdidos: 1 }, canchero: { ganados: 0, perdidos: 2 }, taita: { ganados: 1, perdidos: 0 } };
    const b = { dominguero: { ganados: 2, perdidos: 4 }, canchero: { ganados: 1, perdidos: 2 }, taita: { ganados: 1, perdidos: 0 } };
    const m = mezclarEstadisticas(a, b);
    expect(m).toEqual({ dominguero: { ganados: 3, perdidos: 4 }, canchero: { ganados: 1, perdidos: 2 }, taita: { ganados: 1, perdidos: 0 } });
    expect(mezclarEstadisticas(m, b)).toEqual(m);
  });

  it('lo que baja de la nube se valida: sin nombre o personaje inválido se descarta; contadores raros quedan en 0', () => {
    expect(desdeNube(null)).toBeNull();
    expect(desdeNube({ nombre: '', retrato: 'tanguero' })).toBeNull();
    expect(desdeNube({ nombre: 'Eric', retrato: 'pirata' })).toBeNull();
    const n = desdeNube({ nombre: 'Eric', retrato: 'tanguero', reverso: 'nada', estadisticas: { taita: { ganados: -3, perdidos: 'x' } } })!;
    expect(n.estadisticas.taita).toEqual({ ganados: 0, perdidos: 0 });
    expect(n.reverso).toBeTruthy();
  });

  it('vincular marca la cuenta y mezcla con lo que ya había en la nube', () => {
    let d = conJugador();
    d = registrarResultado(d, 'p1', 'taita', true);
    const nube = aNube({ ...d.perfiles[0]!, estadisticas: { ...d.perfiles[0]!.estadisticas, canchero: { ganados: 5, perdidos: 1 } } });
    const v = vincular(d, 'p1', CUENTA, nube);
    expect(v.perfiles[0]!.cuenta).toEqual(CUENTA);
    expect(v.perfiles[0]!.estadisticas.taita.ganados).toBe(1);
    expect(v.perfiles[0]!.estadisticas.canchero.ganados).toBe(5);
  });

  it('entrar en otro celular agrega el jugador (o actualiza el que ya era de esa cuenta) y lo elige', () => {
    const nube = desdeNube({ nombre: 'Eric', retrato: 'tanguero', estadisticas: { taita: { ganados: 7, perdidos: 2 } } })!;
    const nuevo = incorporar(structuredClone(DATOS_VACIOS), nube, CUENTA, 'p9');
    expect(nuevo.ultimoPerfil).toBe('p9');
    expect(nuevo.perfiles[0]!.estadisticas.taita.ganados).toBe(7);
    // Otra vez: no se duplica.
    const otra = incorporar(nuevo, { ...nube, estadisticas: { ...nube.estadisticas, taita: { ganados: 8, perdidos: 2 } } }, CUENTA, 'p10');
    expect(otra.perfiles).toHaveLength(1);
    expect(otra.perfiles[0]!.estadisticas.taita.ganados).toBe(8);
    // Si en el celular ya hay otro "Eric" sin cuenta, el de la nube se distingue.
    const conOtro = incorporar(conJugador('Eric'), nube, CUENTA, 'p9');
    expect(conOtro.perfiles.map((p) => p.nombre)).toEqual(['Eric', 'Eric (nube)']);
  });

  it('salir de la cuenta deja el jugador con sus estadísticas pero sin cuenta', () => {
    const v = vincular(conJugador(), 'p1', CUENTA, null);
    const s = desvincular(v, 'p1');
    expect(s.perfiles[0]!.cuenta).toBeUndefined();
    expect(s.perfiles).toHaveLength(1);
  });
});
