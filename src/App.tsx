// Raíz de la app: maneja los jugadores guardados en el celular y qué pantalla se ve.
import { useEffect, useState } from 'react';
import type { IdRetrato, IdReverso } from './arte/catalogo';
import { elegirRival, type Rival } from './arte/rival';
import type { Dificultad } from './ia/tipos';
import { Mesa } from './mesa/Mesa';
import { semillaSegura, type Config } from './motor';
import { Ajustes } from './pantallas/Ajustes';
import { Online } from './pantallas/Online';
import { Estadisticas } from './pantallas/Estadisticas';
import { Inicio } from './pantallas/Inicio';
import { Menu } from './pantallas/Menu';
import { NuevoJugador } from './pantallas/NuevoJugador';
import { PrepararPartido } from './pantallas/PrepararPartido';
import {
  actualizarPerfil,
  almacenamientoNavegador,
  borrarPerfil,
  cargar,
  crearPerfil,
  nuevoId,
  elegirPerfil,
  guardar,
  registrarResultado,
  type Datos,
} from './perfil/almacen';
import { cargarAjustes, guardarAjustes, type AjustesEfectos } from './perfil/ajustes';
import { escucharDesbloqueo, sonido } from './sonido/motor';

type Pantalla =
  | { tipo: 'inicio' }
  | { tipo: 'nuevo' }
  | { tipo: 'menu' }
  | { tipo: 'preparar' }
  | { tipo: 'mesa'; config: Config; dificultad: Dificultad; rival: Rival; numero: number }
  | { tipo: 'estadisticas' }
  | { tipo: 'ajustes' }
  | { tipo: 'online' };

const inicial = cargar(almacenamientoNavegador);

/** Link de invitación (?sala=CODIGO): se lee una vez y se saca de la barra de direcciones. */
const salaDelLink = (() => {
  const codigo = new URLSearchParams(globalThis.location?.search ?? '').get('sala');
  if (codigo) globalThis.history?.replaceState(null, '', globalThis.location.pathname);
  return codigo;
})();

export function App() {
  const [datos, setDatos] = useState<Datos>(inicial.datos);
  const [aviso, setAviso] = useState<string | null>(inicial.aviso);
  const [efectos, setEfectos] = useState<AjustesEfectos>(() => cargarAjustes(almacenamientoNavegador));
  const [pantalla, setPantalla] = useState<Pantalla>({ tipo: inicial.datos.perfiles.length > 0 ? 'inicio' : 'nuevo' });
  const perfil = datos.perfiles.find((p) => p.id === datos.ultimoPerfil) ?? null;
  // Si entró con un link de invitación, apenas elige (o crea) su jugador va directo a la sala.
  const [codigoPendiente, setCodigoPendiente] = useState<string | null>(salaDelLink);
  useEffect(() => {
    if (codigoPendiente && pantalla.tipo === 'menu') setPantalla({ tipo: 'online' });
  }, [codigoPendiente, pantalla.tipo]);

  // Sonido: se desbloquea con el primer toque; el murmullo del café suena solo en la mesa.
  useEffect(() => escucharDesbloqueo(), []);
  useEffect(() => sonido.configurar(efectos), [efectos]);
  useEffect(() => sonido.ambiente(efectos.ambiente && pantalla.tipo === 'mesa'), [efectos.ambiente, pantalla.tipo]);

  /** Guarda en el celular; si no se puede, avisa pero la app sigue andando. */
  function actualizar(nuevos: Datos) {
    setDatos(nuevos);
    const r = guardar(almacenamientoNavegador, nuevos);
    setAviso(r.ok ? null : r.error);
  }

  function irA(p: Pantalla) {
    setPantalla(p);
    globalThis.scrollTo?.(0, 0);
  }

  if (pantalla.tipo === 'nuevo' || (pantalla.tipo !== 'inicio' && !perfil)) {
    return (
      <NuevoJugador
        datos={datos}
        onVolver={datos.perfiles.length > 0 ? () => irA({ tipo: 'inicio' }) : null}
        onCrear={(nuevo: { nombre: string; retrato: IdRetrato; reverso: IdReverso }) => {
          actualizar(crearPerfil(datos, nuevo, nuevoId()));
          irA({ tipo: 'menu' });
        }}
      />
    );
  }

  if (pantalla.tipo === 'inicio' || !perfil) {
    return (
      <Inicio
        datos={datos}
        aviso={aviso}
        onEntrar={(id) => {
          actualizar(elegirPerfil(datos, id));
          irA({ tipo: 'menu' });
        }}
        onNuevo={() => irA({ tipo: 'nuevo' })}
      />
    );
  }

  switch (pantalla.tipo) {
    case 'menu':
      return (
        <Menu
          perfil={perfil}
          onJugar={() => irA({ tipo: 'preparar' })}
          onOnline={() => irA({ tipo: 'online' })}
          onEstadisticas={() => irA({ tipo: 'estadisticas' })}
          onAjustes={() => irA({ tipo: 'ajustes' })}
          onCambiarJugador={() => irA({ tipo: 'inicio' })}
        />
      );
    case 'preparar':
      return (
        <PrepararPartido
          onVolver={() => irA({ tipo: 'menu' })}
          onEmpezar={(config, dificultad) => {
            const [rival] = elegirRival(perfil.retrato, semillaSegura());
            irA({ tipo: 'mesa', config, dificultad, rival, numero: Date.now() });
          }}
        />
      );
    case 'mesa':
      return (
        <Mesa
          key={pantalla.numero}
          config={pantalla.config}
          configIA={{ dificultad: pantalla.dificultad, personalidad: pantalla.rival.personalidad }}
          rival={pantalla.rival}
          retratoJugador={perfil.retrato}
          reverso={perfil.reverso}
          efectos={efectos}
          onTerminar={(gane) => actualizar(registrarResultado(datos, perfil.id, pantalla.dificultad, gane))}
          onSalir={() => irA({ tipo: 'menu' })}
        />
      );
    case 'online':
      return (
        <Online
          perfil={perfil}
          efectos={efectos}
          codigoInicial={codigoPendiente}
          onCodigoUsado={() => setCodigoPendiente(null)}
          onVolver={() => irA({ tipo: 'menu' })}
          onJugarContraLaMaquina={() => irA({ tipo: 'preparar' })}
        />
      );
    case 'estadisticas':
      return <Estadisticas perfil={perfil} onVolver={() => irA({ tipo: 'menu' })} />;
    case 'ajustes':
      return (
        <Ajustes
          perfil={perfil}
          efectos={efectos}
          onCambiarEfectos={(nuevos) => {
            setEfectos(nuevos);
            guardarAjustes(almacenamientoNavegador, nuevos);
          }}
          onCambiar={(cambios) => actualizar(actualizarPerfil(datos, perfil.id, cambios))}
          onBorrar={() => {
            actualizar(borrarPerfil(datos, perfil.id));
            irA({ tipo: 'inicio' });
          }}
          onVolver={() => irA({ tipo: 'menu' })}
        />
      );
  }
}
