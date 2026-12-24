import { LOGOS } from '../arte/catalogo';
import { textoResultados, totales, type Datos } from '../perfil/almacen';
import { Retrato } from './Retrato';

/** "¿Quién juega?": elegir uno de los jugadores guardados en el celular o crear uno nuevo. */
export function Inicio({
  datos,
  aviso,
  onEntrar,
  onNuevo,
  onEntrarConCuenta,
}: {
  datos: Datos;
  aviso: string | null;
  onEntrar: (id: string) => void;
  onNuevo: () => void;
  onEntrarConCuenta: () => void;
}) {
  // El último que jugó aparece primero.
  const perfiles = [...datos.perfiles].sort((a, b) => (a.id === datos.ultimoPerfil ? -1 : b.id === datos.ultimoPerfil ? 1 : 0));
  const hayJugadores = perfiles.length > 0;

  return (
    <main className="pantalla inicio">
      <img className="logo-principal" src={LOGOS.principal.src} srcSet={LOGOS.principal.srcset} sizes="(max-width: 480px) 90vw, 440px" alt="Truco Argentino" />
      <p className="firma">By Eric Nofal</p>
      {aviso && <p className="aviso">{aviso}</p>}

      {hayJugadores ? (
        <section aria-labelledby="titulo-quien">
          <h1 id="titulo-quien">¿Quién juega?</h1>
          <ul className="lista-jugadores">
            {perfiles.map((p) => {
              const t = totales(p);
              return (
                <li key={p.id}>
                  <button className="jugador" onClick={() => onEntrar(p.id)}>
                    <Retrato id={p.retrato} ancho={56} redondo decorativo />
                    <span className="datos">
                      <span className="nombre">{p.nombre}</span>
                      <span className="detalle">
                        {textoResultados(t)}
                      </span>
                    </span>
                    <span className="entrar" aria-hidden="true">Entrar</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button className="boton" onClick={onNuevo}>
            Nuevo jugador
          </button>
          <button className="enlace" onClick={onEntrarConCuenta}>
            Entrar con mi cuenta
          </button>
        </section>
      ) : (
        <section className="cartel bienvenida">
          <h1>Bienvenido a la mesa</h1>
          <p>Creá tu jugador: elegí tu nombre y tu personaje. Se guarda en este celular.</p>
          <button className="boton principal" onClick={onNuevo}>
            Crear mi jugador
          </button>
        </section>
      )}
    </main>
  );
}
