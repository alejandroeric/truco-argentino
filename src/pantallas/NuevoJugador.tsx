import { useState } from 'react';
import { REVERSOS, RETRATOS, type IdRetrato, type IdReverso } from '../arte/catalogo';
import { LARGO_MAXIMO_NOMBRE, MENSAJE_NOMBRE, validarNombre, type Datos } from '../perfil/almacen';
import { Reverso } from './Reverso';
import { Retrato } from './Retrato';

export function NuevoJugador({
  datos,
  onCrear,
  onVolver,
  onEntrarConCuenta,
}: {
  datos: Datos;
  onCrear: (nuevo: { nombre: string; retrato: IdRetrato; reverso: IdReverso }) => void;
  onVolver: (() => void) | null;
  /** Fase 5e: traer un jugador guardado en la nube (celular nuevo). */
  onEntrarConCuenta?: () => void;
}) {
  const [nombre, setNombre] = useState('');
  const [elegido, setElegido] = useState<IdRetrato | null>(null);
  const [reverso, setReverso] = useState<IdReverso>(REVERSOS[0]!.id);
  const [intento, setIntento] = useState(false);

  const errorNombre = validarNombre(datos, nombre);
  const faltaRetrato = elegido === null;

  function crear() {
    setIntento(true);
    if (errorNombre || !elegido) return;
    onCrear({ nombre, retrato: elegido, reverso });
  }

  return (
    <main className="pantalla">
      <div className="encabezado">
        <h1>Nuevo jugador</h1>
        {onVolver && (
          <button className="enlace" onClick={onVolver}>
            Volver
          </button>
        )}
      </div>

      <div>
        <label htmlFor="nombre">Tu nombre en la mesa</label>
        <input
          id="nombre"
          type="text"
          value={nombre}
          maxLength={LARGO_MAXIMO_NOMBRE + 5}
          autoComplete="nickname"
          onChange={(e) => setNombre(e.target.value)}
          aria-invalid={intento && errorNombre !== null}
          aria-describedby="error-nombre"
        />
        <p id="error-nombre" className="error" role="alert">
          {intento && errorNombre ? MENSAJE_NOMBRE[errorNombre] : ''}
        </p>
      </div>

      <section aria-labelledby="titulo-personaje">
        <h2 id="titulo-personaje">Elegí tu personaje</h2>
        <div className="grilla-retratos">
          {RETRATOS.map((r) => (
            <button key={r.id} className="opcion-retrato" aria-pressed={elegido === r.id} onClick={() => setElegido(r.id)}>
              <Retrato id={r.id} ancho={200} decorativo />
              <span className="apodo">{r.apodo}</span>
            </button>
          ))}
        </div>
        {intento && faltaRetrato && (
          <p className="error" role="alert">
            Tocá un personaje para elegirlo.
          </p>
        )}
      </section>

      <fieldset>
        <legend>Reverso de tus cartas</legend>
        <div className="grilla-reversos">
          {REVERSOS.map((r) => (
            <label key={r.id} className="opcion-reverso">
              <input type="radio" name="reverso" checked={reverso === r.id} onChange={() => setReverso(r.id)} />
              <Reverso id={r.id} />
              <span>{r.nombre}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <button className="boton principal" onClick={crear}>
        Crear y entrar a la mesa
      </button>
      {onEntrarConCuenta && (
        <button className="enlace" onClick={onEntrarConCuenta}>
          ¿Ya guardaste tu jugador en la nube? Entrá con tu cuenta
        </button>
      )}
    </main>
  );
}
