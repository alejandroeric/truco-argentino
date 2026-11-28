import { useState } from 'react';
import { REVERSOS, RETRATOS, type IdRetrato, type IdReverso } from '../arte/catalogo';
import type { Perfil } from '../perfil/almacen';
import { Retrato } from './Retrato';
import { Reverso } from './Reverso';

export function Ajustes({
  perfil,
  onCambiar,
  onBorrar,
  onVolver,
}: {
  perfil: Perfil;
  onCambiar: (cambios: { retrato?: IdRetrato; reverso?: IdReverso }) => void;
  onBorrar: () => void;
  onVolver: () => void;
}) {
  const [confirmando, setConfirmando] = useState(false);

  return (
    <main className="pantalla">
      <div className="encabezado">
        <h1>Ajustes</h1>
        <button className="enlace" onClick={onVolver}>
          Volver
        </button>
      </div>

      <section aria-labelledby="titulo-personaje">
        <h2 id="titulo-personaje">Tu personaje</h2>
        <div className="grilla-retratos">
          {RETRATOS.map((r) => (
            <button
              key={r.id}
              className="opcion-retrato"
              aria-pressed={perfil.retrato === r.id}
              onClick={() => onCambiar({ retrato: r.id })}
            >
              <Retrato id={r.id} ancho={200} decorativo />
              <span className="apodo">{r.apodo}</span>
            </button>
          ))}
        </div>
      </section>

      <fieldset>
        <legend>Reverso de tus cartas</legend>
        <div className="grilla-reversos">
          {REVERSOS.map((r) => (
            <label key={r.id} className="opcion-reverso">
              <input type="radio" name="reverso" checked={perfil.reverso === r.id} onChange={() => onCambiar({ reverso: r.id })} />
              <Reverso id={r.id} />
              <span>{r.nombre}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <section className="cartel zona-peligro" aria-labelledby="titulo-borrar">
        <h2 id="titulo-borrar">Borrar jugador</h2>
        {confirmando ? (
          <>
            <p>
              Se borra <strong>{perfil.nombre}</strong> con todas sus estadísticas de este celular. No se puede deshacer.
            </p>
            <div className="botones-confirmar">
              <button className="boton peligro" onClick={onBorrar}>
                Borrar a {perfil.nombre}
              </button>
              <button className="boton" onClick={() => setConfirmando(false)}>
                No, dejarlo
              </button>
            </div>
          </>
        ) : (
          <button className="boton" onClick={() => setConfirmando(true)}>
            Borrar este jugador
          </button>
        )}
      </section>
    </main>
  );
}
