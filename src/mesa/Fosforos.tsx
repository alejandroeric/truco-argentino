// Anotador de fósforos (REGLAS 2.3, reglamento 9): cuadrados de 5 puntos, cuatro lados y una
// diagonal. A 30 se separan las malas de las buenas con una raya.

const LADO = 16;
const M = 2.5; // margen

/** Los cinco fósforos de un cuadrado, en el orden en que se ponen: arriba, derecha, abajo, izquierda, diagonal. */
const TRAZOS: readonly [number, number, number, number][] = [
  [M, M, LADO - M, M],
  [LADO - M, M, LADO - M, LADO - M],
  [LADO - M, LADO - M, M, LADO - M],
  [M, LADO - M, M, M],
  [M, LADO - M, LADO - M, M],
];

function Cuadrado({ puntos }: { puntos: number }) {
  return (
    <svg viewBox={`0 0 ${LADO} ${LADO}`} width={LADO} height={LADO} aria-hidden="true" className="cuadrado">
      {TRAZOS.map(([x1, y1, x2, y2], i) =>
        i < puntos ? (
          <g key={i}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} className="palito" />
            <circle cx={x2} cy={y2} r={1.9} className="cabeza" />
          </g>
        ) : (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className="vacio" />
        ),
      )}
    </svg>
  );
}

export function Fosforos({ puntos, objetivo, nombre }: { puntos: number; objetivo: number; nombre: string }) {
  const cuadrados = Array.from({ length: objetivo / 5 }, (_, i) => Math.max(0, Math.min(5, puntos - i * 5)));
  const malas = objetivo === 30 ? cuadrados.slice(0, 3) : cuadrados;
  const buenas = objetivo === 30 ? cuadrados.slice(3) : [];
  const enBuenas = objetivo === 30 && puntos > 15;
  return (
    <div className="fosforos" role="img" aria-label={`${nombre}: ${puntos} puntos${enBuenas ? ', en buenas' : ''}`}>
      <span className="quien">{nombre}</span>
      <span className="cuadros">
        {malas.map((p, i) => (
          <Cuadrado key={i} puntos={p} />
        ))}
        {buenas.length > 0 && <span className="raya" aria-hidden="true" />}
        {buenas.map((p, i) => (
          <Cuadrado key={`b${i}`} puntos={p} />
        ))}
      </span>
      <span className="numero">{puntos}</span>
    </div>
  );
}
