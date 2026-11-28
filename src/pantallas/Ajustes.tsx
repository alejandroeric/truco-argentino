import { useState } from 'react';
import { REVERSOS, RETRATOS, type IdRetrato, type IdReverso } from '../arte/catalogo';
import type { Perfil } from '../perfil/almacen';
import type { AjustesEfectos } from '../perfil/ajustes';
import { Retrato } from './Retrato';
import { Reverso } from './Reverso';

const OPCIONES_EFECTOS: { clave: 'sacudir' | 'vibrar' | 'destellos'; texto: string; detalle: string }[] = [
  { clave: 'sacudir', texto: 'Sacudir la mesa', detalle: 'En las jugadas grandes: retruco, vale cuatro, falta envido.' },
  { clave: 'vibrar', texto: 'Vibrar el celular', detalle: 'En las mismas jugadas grandes.' },
  { clave: 'destellos', texto: 'Destellos', detalle: 'Un brillo corto al ganar una ronda.' },
];

export function Ajustes({
  perfil,
  efectos,
  onCambiar,
  onCambiarEfectos,
  onBorrar,
  onVolver,
}: {
  perfil: Perfil;
  efectos: AjustesEfectos;
  onCambiar: (cambios: { retrato?: IdRetrato; reverso?: IdReverso }) => void;
  onCambiarEfectos: (efectos: AjustesEfectos) => void;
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

      <fieldset>
        <legend>Efectos de la mesa</legend>
        <div className="opciones">
          {OPCIONES_EFECTOS.map((o) => (
            <label key={o.clave} className="opcion">
              <input
                type="checkbox"
                checked={efectos[o.clave]}
                onChange={(e) => onCambiarEfectos({ ...efectos, [o.clave]: e.target.checked })}
              />
              <span>
                {o.texto}
                <span className="detalle">{o.detalle}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="nota">Si tu celular tiene activado "reducir movimiento", la mesa ya se mueve lo mínimo.</p>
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
