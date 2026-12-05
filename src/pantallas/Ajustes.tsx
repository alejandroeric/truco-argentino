import { useState } from 'react';
import { REVERSOS, RETRATOS, type IdRetrato, type IdReverso } from '../arte/catalogo';
import type { Perfil } from '../perfil/almacen';
import type { AjustesEfectos, Canal } from '../perfil/ajustes';
import { Retrato } from './Retrato';
import { Reverso } from './Reverso';

const OPCIONES_EFECTOS: { clave: 'sacudir' | 'vibrar' | 'destellos'; texto: string; detalle: string }[] = [
  { clave: 'sacudir', texto: 'Sacudir la mesa', detalle: 'En las jugadas grandes: retruco, vale cuatro, falta envido.' },
  { clave: 'vibrar', texto: 'Vibrar el celular', detalle: 'En las mismas jugadas grandes.' },
  { clave: 'destellos', texto: 'Destellos', detalle: 'Un brillo corto al ganar una ronda.' },
];

const CANALES: { canal: Canal; texto: string }[] = [
  { canal: 'efectos', texto: 'Efectos (cartas, golpes, fósforos)' },
  { canal: 'voces', texto: 'Voces de los personajes' },
  { canal: 'ambiente', texto: 'Murmullo del café' },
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

      <fieldset>
        <legend>Sonido</legend>
        <div className="opciones">
          {CANALES.map(({ canal, texto }) => (
            <label key={canal} className="volumen">
              <span>
                {texto} <span className="valor">{Math.round(efectos.volumen[canal] * 100)}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(efectos.volumen[canal] * 100)}
                onChange={(e) =>
                  onCambiarEfectos({ ...efectos, volumen: { ...efectos.volumen, [canal]: Number(e.target.value) / 100 } })
                }
              />
            </label>
          ))}
          <label className="opcion">
            <input
              type="checkbox"
              checked={efectos.ambiente}
              onChange={(e) => onCambiarEfectos({ ...efectos, ambiente: e.target.checked })}
            />
            <span>
              Murmullo del café durante la partida
              <span className="detalle">Gente de fondo, tazas, alguna silla. Viene apagado.</span>
            </span>
          </label>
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
      <p className="nota version">{textoVersion()}</p>
    </main>
  );
}

/** "Versión del 04/12, 21:30 (ace30c5)": para saber si el celular ya tiene la última. */
function textoVersion(): string {
  const f = new Date(__VERSION__.fecha);
  const dos = (n: number) => String(n).padStart(2, '0');
  const cuando = `${dos(f.getDate())}/${dos(f.getMonth() + 1)}, ${dos(f.getHours())}:${dos(f.getMinutes())}`;
  return `Versión del ${cuando}${__VERSION__.commit ? ` (${__VERSION__.commit})` : ' (en desarrollo)'}`;
}
