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
import { PantallaCuenta } from './pantallas/Cuenta';
import { AvisosApp } from './pwa/AvisosApp';
import { bajarJugador, salirDeLaCuenta, subirJugador } from './online/cuenta';
import { aNube, desvincular, incorporar, vincular } from './perfil/nube';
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
  | { tipo: 'online' }
  | { tipo: 'cuenta' }
  | { tipo: 'entrarConCuenta' };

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
    // Si el jugador está guardado en la nube, se sube (sin esperar; si no hay internet, la próxima).
    const activo = nuevos.perfiles.find((p) => p.id === nuevos.ultimoPerfil);
    if (activo?.cuenta) void subirJugador(aNube(activo), activo.cuenta.usuario);
  }

  /** Antes de la primera vez que se toca la nube, una copia de lo guardado en el celular. */
  function backupAntesDeLaNube() {
    const CLAVE_BACKUP = 'truco.datos.backup-antes-de-la-nube';
    try {
      const actual = globalThis.localStorage.getItem('truco.datos');
      if (actual && !globalThis.localStorage.getItem(CLAVE_BACKUP)) globalThis.localStorage.setItem(CLAVE_BACKUP, actual);
    } catch {
      /* sin backup no se frena nada: la mezcla nunca borra estadísticas */
    }
  }

  // Al abrir: si tu jugador está en la nube, se traen las partidas jugadas en otro celular.
  const idConCuenta = perfil?.cuenta ? perfil.id : null;
  useEffect(() => {
    if (!idConCuenta) return;
    let vigente = true;
    void bajarJugador().then((r) => {
      if (!vigente || !r.ok || !r.valor) return;
      setDatos((antes) => {
        const p = antes.perfiles.find((x) => x.id === idConCuenta);
        if (!p?.cuenta) return antes;
        const nuevos = vincular(antes, idConCuenta, p.cuenta, r.valor);
        guardar(almacenamientoNavegador, nuevos);
        return nuevos;
      });
    });
    return () => {
      vigente = false;
    };
  }, [idConCuenta]);

  function irA(p: Pantalla) {
    setPantalla(p);
    globalThis.scrollTo?.(0, 0);
  }

  const vista = (() => {
    if (pantalla.tipo === 'entrarConCuenta') {
      return (
        <PantallaCuenta
          modo="entrar"
          onListo={(cuenta, nube) => {
            if (!nube) return;
            backupAntesDeLaNube();
            actualizar(incorporar(datos, nube, cuenta, nuevoId()));
            irA({ tipo: 'menu' });
          }}
          onVolver={() => irA({ tipo: datos.perfiles.length > 0 ? 'inicio' : 'nuevo' })}
        />
      );
    }

    if (pantalla.tipo === 'nuevo' || (pantalla.tipo !== 'inicio' && !perfil)) {
      return (
        <NuevoJugador
          datos={datos}
          onVolver={datos.perfiles.length > 0 ? () => irA({ tipo: 'inicio' }) : null}
          onEntrarConCuenta={() => irA({ tipo: 'entrarConCuenta' })}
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
          onEntrarConCuenta={() => irA({ tipo: 'entrarConCuenta' })}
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
            onCuenta={() => irA({ tipo: 'cuenta' })}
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
      case 'cuenta':
        return (
          <PantallaCuenta
            modo="guardar"
            perfil={perfil}
            onListo={(cuenta, nube) => {
              backupAntesDeLaNube();
              actualizar(vincular(datos, perfil.id, cuenta, nube));
            }}
            onSalirDeLaCuenta={() => {
              void salirDeLaCuenta();
              actualizar(desvincular(datos, perfil.id));
            }}
            onVolver={() => irA({ tipo: 'menu' })}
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
  })();

  // Avisos (versión nueva, instalar): nunca en la mesa ni en el online, para no cortar un partido.
  const tranquila = pantalla.tipo !== 'mesa' && pantalla.tipo !== 'online';
  return (
    <>
      {vista}
      <AvisosApp visible={tranquila} />
    </>
  );
}
