import { useState } from 'react';
import { NOMBRES_DIFICULTAD } from '../ia/niveles';
import type { Dificultad } from '../ia/tipos';
import type { Config } from '../motor';

const DESCRIPCION: Record<Dificultad, string> = {
  dominguero: 'Juega según lo que tiene. Ideal para arrancar.',
  canchero: 'Hace la cuenta del envido, miente con criterio y sabe decir "no quiero".',
  taita: 'Te lee, desconfía de todo y miente sin que le encuentres el patrón.',
};

export function PrepararPartido({
  onEmpezar,
  onVolver,
}: {
  onEmpezar: (config: Config, dificultad: Dificultad) => void;
  onVolver: () => void;
}) {
  const [dificultad, setDificultad] = useState<Dificultad>('canchero');
  const [puntos, setPuntos] = useState<15 | 30>(30);
  const [conFlor, setConFlor] = useState(false);
  const [chicos, setChicos] = useState<1 | 3>(3);

  return (
    <main className="pantalla">
      <div className="encabezado">
        <h1>Armar la mesa</h1>
        <button className="enlace" onClick={onVolver}>
          Volver
        </button>
      </div>

      <fieldset>
        <legend>Dificultad</legend>
        <div className="opciones">
          {(Object.keys(NOMBRES_DIFICULTAD) as Dificultad[]).map((d) => (
            <label key={d} className="opcion">
              <input type="radio" name="dificultad" checked={dificultad === d} onChange={() => setDificultad(d)} />
              <span>
                {NOMBRES_DIFICULTAD[d]}
                <span className="detalle">{DESCRIPCION[d]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Puntos por chico</legend>
        <div className="opciones dos">
          <label className="opcion">
            <input type="radio" name="puntos" checked={puntos === 30} onChange={() => setPuntos(30)} />
            <span>
              A 30<span className="detalle">Malas y buenas</span>
            </span>
          </label>
          <label className="opcion">
            <input type="radio" name="puntos" checked={puntos === 15} onChange={() => setPuntos(15)} />
            <span>
              A 15<span className="detalle">Partido corto</span>
            </span>
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Flor</legend>
        <div className="opciones dos">
          <label className="opcion">
            <input type="radio" name="flor" checked={!conFlor} onChange={() => setConFlor(false)} />
            <span>Sin flor</span>
          </label>
          <label className="opcion">
            <input type="radio" name="flor" checked={conFlor} onChange={() => setConFlor(true)} />
            <span>Con flor</span>
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Chicos</legend>
        <div className="opciones dos">
          <label className="opcion">
            <input type="radio" name="chicos" checked={chicos === 1} onChange={() => setChicos(1)} />
            <span>
              1 chico<span className="detalle">Partido rápido</span>
            </span>
          </label>
          <label className="opcion">
            <input type="radio" name="chicos" checked={chicos === 3} onChange={() => setChicos(3)} />
            <span>
              Al mejor de 3<span className="detalle">Gana el que lleva 2</span>
            </span>
          </label>
        </div>
      </fieldset>

      <p className="nota">El rival y su forma de jugar salen al azar.</p>

      <button className="boton principal" onClick={() => onEmpezar({ puntosPorChico: puntos, conFlor, chicos }, dificultad)}>
        Sentarse a jugar
      </button>
    </main>
  );
}
