// Mezcla justa y reproducible.
// - La semilla sale del azar seguro del navegador (crypto.getRandomValues).
// - Las cartas se mezclan con un generador determinístico (sfc32) a partir de esa semilla,
//   con Fisher-Yates. Misma semilla => misma mezcla, para poder reproducir una partida.
// El estado del generador se guarda en la partida, así una partida guardada sigue igual.

export type EstadoRng = readonly [number, number, number, number];

/** Semilla nueva con el azar seguro del sistema. */
export function semillaSegura(): EstadoRng {
  const valores = new Uint32Array(4);
  globalThis.crypto.getRandomValues(valores);
  if (valores.every((v) => v === 0)) valores[0] = 1;
  return [valores[0]!, valores[1]!, valores[2]!, valores[3]!];
}

/** Semilla a partir de un número (para tests y reproducciones). Usa splitmix32. */
export function rngDesdeNumero(n: number): EstadoRng {
  let x = n >>> 0;
  const siguiente = (): number => {
    x = (x + 0x9e3779b9) >>> 0;
    let z = x;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    return (z ^ (z >>> 16)) >>> 0;
  };
  return [siguiente(), siguiente(), siguiente(), siguiente()];
}

/** Un entero de 32 bits sin signo y el estado siguiente (sfc32). Función pura. */
export function siguienteUint32(estado: EstadoRng): [number, EstadoRng] {
  let [a, b, cc, d] = estado;
  let t = (a + b) | 0;
  a = b ^ (b >>> 9);
  b = (cc + (cc << 3)) | 0;
  cc = (cc << 21) | (cc >>> 11);
  d = (d + 1) | 0;
  t = (t + d) | 0;
  cc = (cc + t) | 0;
  return [t >>> 0, [a >>> 0, b >>> 0, cc >>> 0, d >>> 0]];
}

/** Entero uniforme entre 0 y n-1, sin sesgo (descarta los valores que sobran). */
export function enteroMenorQue(estado: EstadoRng, n: number): [number, EstadoRng] {
  if (n <= 0 || n > 0x100000000) throw new Error(`Rango inválido: ${n}`);
  const limite = Math.floor(0x100000000 / n) * n;
  let e = estado;
  for (;;) {
    const [u, siguiente] = siguienteUint32(e);
    e = siguiente;
    if (u < limite) return [u % n, e];
  }
}

/** Fisher-Yates: j entre 0 e i inclusive. Devuelve una copia mezclada y el estado nuevo. */
export function mezclar<T>(elementos: readonly T[], estado: EstadoRng): [T[], EstadoRng] {
  const copia = [...elementos];
  let e = estado;
  for (let i = copia.length - 1; i > 0; i--) {
    const [j, siguiente] = enteroMenorQue(e, i + 1);
    e = siguiente;
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return [copia, e];
}
