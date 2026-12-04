import { LOGOS } from '../arte/catalogo';
import { textoResultados, totales, type Perfil } from '../perfil/almacen';
import { Retrato } from './Retrato';
import { BotonReglas } from '../reglas/Reglas';

export function Menu({
  perfil,
  onJugar,
  onOnline,
  onEstadisticas,
  onAjustes,
  onCuenta,
  onCambiarJugador,
}: {
  perfil: Perfil;
  onJugar: () => void;
  onOnline: () => void;
  onEstadisticas: () => void;
  onAjustes: () => void;
  onCuenta: () => void;
  onCambiarJugador: () => void;
}) {
  const t = totales(perfil);
  return (
    <main className="pantalla menu">
      <h1 className="solo-lector">Menú principal</h1>
      <BotonReglas className="arriba-derecha" />
      <img className="logo-interno" src={LOGOS.interno.src} srcSet={LOGOS.interno.srcset} sizes="(max-width: 480px) 70vw, 320px" alt="Truco Argentino" />

      <section className="cartel jugador-actual" aria-label="Tu jugador">
        <Retrato id={perfil.retrato} ancho={72} redondo decorativo />
        <div>
          <p className="nombre">{perfil.nombre}</p>
          <p className="nota">
            {textoResultados(t)}
          </p>
        </div>
      </section>

      <nav className="opciones-menu" aria-label="Menú">
        <button className="boton principal" onClick={onJugar}>
          Jugar contra la máquina
        </button>
        <button className="boton" onClick={onOnline}>
          Jugar online
        </button>
        <button className="boton" onClick={onEstadisticas}>
          Mis estadísticas
        </button>
        <button className="boton" onClick={onAjustes}>
          Ajustes
        </button>
        <button className="boton" onClick={onCuenta}>
          {perfil.cuenta ? 'Mi cuenta' : 'Guardar en la nube'}
        </button>
      </nav>

      <button className="enlace" onClick={onCambiarJugador}>
        Cambiar de jugador
      </button>
    </main>
  );
}
