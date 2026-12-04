// Fase 5e: cuenta optativa. "Guardar en la nube" vincula el jugador que estás usando con tu mail;
// "Entrar con mi cuenta" trae tu jugador a otro celular. Se entra con un código de 6 números.
import { useState } from 'react';
import type { Perfil } from '../perfil/almacen';
import type { PerfilNube } from '../perfil/nube';
import { bajarJugador, confirmarCodigo, mailValido, pedirCodigo } from '../online/cuenta';

type Cuenta = { email: string; usuario: string };
type Paso = { tipo: 'mail' } | { tipo: 'codigo' } | { tipo: 'trabajando'; texto: string };

export function PantallaCuenta({
  modo,
  perfil,
  onListo,
  onSalirDeLaCuenta,
  onVolver,
}: {
  /** guardar: vincular el jugador actual. entrar: traer el jugador de la cuenta a este celular. */
  modo: 'guardar' | 'entrar';
  perfil?: Perfil;
  /** Ya entró: la cuenta y el jugador que había en la nube (null si no había ninguno). */
  onListo: (cuenta: Cuenta, nube: PerfilNube | null) => void;
  onSalirDeLaCuenta?: () => void;
  onVolver: () => void;
}) {
  const [paso, setPaso] = useState<Paso>({ tipo: 'mail' });
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function mandarCodigo() {
    setError(null);
    setPaso({ tipo: 'trabajando', texto: 'Mandando el código…' });
    const r = await pedirCodigo(email);
    if (!r.ok) {
      setError(r.error);
      setPaso({ tipo: 'mail' });
      return;
    }
    setCodigo('');
    setPaso({ tipo: 'codigo' });
  }

  async function confirmar() {
    setError(null);
    setPaso({ tipo: 'trabajando', texto: 'Confirmando…' });
    const r = await confirmarCodigo(email, codigo);
    if (!r.ok) {
      setError(r.error);
      setPaso({ tipo: 'codigo' });
      return;
    }
    const nube = await bajarJugador();
    if (!nube.ok) {
      setError(nube.error);
      setPaso({ tipo: 'codigo' });
      return;
    }
    if (modo === 'entrar' && !nube.valor) {
      setError('Esta cuenta todavía no tiene un jugador guardado. Entrá con tu jugador y tocá "Guardar en la nube".');
      setPaso({ tipo: 'mail' });
      return;
    }
    onListo(r.valor, nube.valor);
  }

  const titulo = modo === 'guardar' ? 'Guardar en la nube' : 'Entrar con mi cuenta';

  return (
    <main className="pantalla cuenta">
      <div className="encabezado">
        <h1>{perfil?.cuenta ? 'Mi cuenta' : titulo}</h1>
        <button className="enlace" onClick={onVolver}>
          Volver
        </button>
      </div>

      <section className="cartel" aria-live="polite">
        {perfil?.cuenta ? (
          <>
            <p>
              <strong>{perfil.nombre}</strong> está guardado en la nube con <strong>{perfil.cuenta.email}</strong>.
            </p>
            <p className="nota">Después de cada partido se guarda solo. En otro celular, tocá "Entrar con mi cuenta" y aparece con todas sus estadísticas.</p>
            <button className="boton" onClick={onSalirDeLaCuenta}>
              Salir de la cuenta
            </button>
            <p className="nota">Si salís, el jugador queda en este celular pero deja de guardarse en la nube.</p>
          </>
        ) : (
          <>
            {paso.tipo === 'trabajando' && <p>{paso.texto}</p>}

            {paso.tipo === 'mail' && (
              <form
                className="entrar-codigo"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (mailValido(email)) void mandarCodigo();
                }}
              >
                <p className="nota">
                  {modo === 'guardar'
                    ? `Guardá a ${perfil?.nombre ?? 'tu jugador'} con tu mail para no perder sus estadísticas y usarlo en otro celular. No hace falta contraseña: te mandamos un código.`
                    : 'Escribí el mail con el que guardaste tu jugador. Te mandamos un código para entrar.'}
                </p>
                <label htmlFor="mail-cuenta">Tu mail</label>
                <input
                  id="mail-cuenta"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@mail.com"
                  autoComplete="email"
                  inputMode="email"
                />
                <button className="boton principal" type="submit" disabled={!mailValido(email)}>
                  Mandame el código
                </button>
              </form>
            )}

            {paso.tipo === 'codigo' && (
              <form
                className="entrar-codigo"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (codigo.length >= 6) void confirmar();
                }}
              >
                <p className="nota">
                  Te mandamos un código a <strong>{email.trim()}</strong>. Si no llega en un minuto, mirá en "Spam".
                </p>
                <label htmlFor="codigo-cuenta">Código</label>
                <input
                  id="codigo-cuenta"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="123456"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  maxLength={8}
                />
                <button className="boton principal" type="submit" disabled={codigo.length < 6}>
                  Confirmar
                </button>
                <button className="enlace" type="button" onClick={() => setPaso({ tipo: 'mail' })}>
                  Cambiar el mail o pedir otro código
                </button>
              </form>
            )}

            {error && <p className="error-online">{error}</p>}
          </>
        )}
      </section>
    </main>
  );
}
