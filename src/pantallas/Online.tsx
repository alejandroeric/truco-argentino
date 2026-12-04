// "Jugar online" (Fase 5a y 5c): se conecta, entra sin registrarse y maneja la sala: crearla
// (código + link para WhatsApp) o entrar con un código. Cuando están los dos, la partida ya corre
// en el servidor; la mesa online llega en la 5d.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { VistaJugador } from '../motor';
import { consultarServidor, entrarSinRegistro, type ResultadoEntrada } from '../online/conexion';
import { Mesa } from '../mesa/Mesa';
import type { Perfil } from '../perfil/almacen';
import type { AjustesEfectos } from '../perfil/ajustes';
import type { Config } from '../motor';
import {
  abandonarSala,
  canalDeSala,
  crearSala,
  escucharVista,
  guardarSala,
  jugar,
  leerRival,
  leerVista,
  presentarme,
  reclamarAusencia,
  reclamarTiempo,
  type PerfilEnSala,
  linkDeSala,
  normalizarCodigo,
  salaGuardada,
  unirseConCodigo,
  type Sala,
} from '../online/salas';

type Estado =
  | { tipo: 'conectando' }
  | { tipo: 'elegir'; error?: string }
  | { tipo: 'trabajando'; texto: string }
  | { tipo: 'esperando'; sala: Sala }
  | { tipo: 'jugando'; sala: Sala; vista: VistaJugador }
  | { tipo: 'dormido' }
  | { tipo: 'sinConfigurar' }
  | { tipo: 'anonimoApagado' }
  | { tipo: 'error'; detalle: string };

function desdeEntrada(r: Exclude<ResultadoEntrada, { ok: true }>): Estado {
  if (r.motivo === 'error') return { tipo: 'error', detalle: r.detalle ?? '' };
  return { tipo: r.motivo };
}

export function Online({
  perfil,
  efectos,
  codigoInicial,
  onCodigoUsado,
  onVolver,
  onJugarContraLaMaquina,
}: {
  perfil: Perfil;
  efectos: AjustesEfectos;
  /** Código que vino en el link de invitación: entra directo. */
  codigoInicial: string | null;
  onCodigoUsado: () => void;
  onVolver: () => void;
  onJugarContraLaMaquina: () => void;
}) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'conectando' });
  const [codigo, setCodigo] = useState('');
  const [copiado, setCopiado] = useState(false);
  const dejarDeEscuchar = useRef<() => void>(() => {});
  const [rival, setRival] = useState<PerfilEnSala | null>(null);
  /** Cómo se juega la sala que creás: a 15 o a 30, con o sin flor. */
  const [configSala, setConfigSala] = useState<Config>({ puntosPorChico: 30, conFlor: false });

  /** Ya en una sala: escucha en tiempo real hasta que empiece (y después, cada jugada). */
  const seguirSala = useCallback(
    (sala: Sala) => {
      guardarSala(sala);
      dejarDeEscuchar.current();
      setEstado({ tipo: 'esperando', sala });
      void presentarme(sala.partida, perfil.nombre, perfil.retrato);
      // Hasta que empieza la partida; de ahí en adelante escucha la mesa.
      dejarDeEscuchar.current = escucharVista(sala.partida, (vista) => {
        dejarDeEscuchar.current();
        setEstado({ tipo: 'jugando', sala, vista });
      });
    },
    [perfil.nombre, perfil.retrato],
  );

  // Ya en juego: quién es el rival (se presenta apenas entra; se reintenta un ratito).
  const salaEnJuego = estado.tipo === 'jugando' ? estado.sala : null;
  useEffect(() => {
    if (!salaEnJuego) return;
    let vivo = true;
    let intentos = 0;
    const buscar = async () => {
      const r = await leerRival(salaEnJuego);
      if (!vivo) return;
      if (r) setRival(r);
      else if (++intentos < 15) setTimeout(() => void buscar(), 1000);
      else setRival({ nombre: 'Tu amigo', retrato: 'tanguero' });
    };
    void buscar();
    return () => {
      vivo = false;
    };
  }, [salaEnJuego]);

  const entrarConCodigo = useCallback(
    async (texto: string) => {
      setEstado({ tipo: 'trabajando', texto: 'Entrando a la sala…' });
      const r = await unirseConCodigo(texto);
      if (r.ok) seguirSala(r.valor);
      else setEstado({ tipo: 'elegir', error: r.error });
    },
    [seguirSala],
  );

  const conectar = useCallback(async () => {
    setEstado({ tipo: 'conectando' });
    const servidor = await consultarServidor();
    if (servidor !== 'despierto') return setEstado({ tipo: servidor });
    const entrada = await entrarSinRegistro();
    if (!entrada.ok) return setEstado(desdeEntrada(entrada));
    // ¿Venía con un link de invitación? Entra directo.
    if (codigoInicial) {
      onCodigoUsado();
      return entrarConCodigo(codigoInicial);
    }
    // ¿Había una sala abierta (se cortó la conexión, cerró la página)? La retoma.
    const guardada = salaGuardada();
    if (guardada && (guardada.silla === 0 || (await leerVista(guardada.partida)))) return seguirSala(guardada);
    if (guardada) guardarSala(null);
    setEstado({ tipo: 'elegir' });
  }, [codigoInicial, onCodigoUsado, entrarConCodigo, seguirSala]);

  // Conecta una sola vez al abrir la pantalla (en desarrollo React monta dos veces, y con el link de
  // invitación eso intentaba sentarse dos veces).
  const conectado = useRef(false);
  useEffect(() => {
    if (!conectado.current) {
      conectado.current = true;
      void conectar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => dejarDeEscuchar.current(), []);

  async function crear(config: Config = configSala) {
    setEstado({ tipo: 'trabajando', texto: 'Creando la sala…' });
    const r = await crearSala(config);
    if (r.ok) seguirSala(r.valor);
    else setEstado({ tipo: 'elegir', error: r.error });
  }

  function salirDeLaSala() {
    // Cancelar la sala esperando a alguien: se cierra, así el link ya no sirve.
    if (estado.tipo === 'esperando') void abandonarSala(estado.sala.partida);
    dejarDeEscuchar.current();
    guardarSala(null);
    setEstado({ tipo: 'elegir' });
  }

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin portapapeles (página no segura): el link queda a la vista para copiarlo a mano.
    }
  }

  if (estado.tipo === 'jugando' && rival) {
    const sala = estado.sala;
    return (
      <Mesa
        key={sala.partida}
        config={estado.vista.config}
        rival={{ retrato: rival.retrato, personalidad: 'laTurca' }}
        retratoJugador={perfil.retrato}
        reverso={perfil.reverso}
        efectos={efectos}
        onTerminar={() => {}}
        onSalir={() => {
          guardarSala(null);
          setRival(null);
          setEstado({ tipo: 'elegir' });
        }}
        online={{
          vistaInicial: estado.vista,
          nombreRival: rival.nombre || 'Tu amigo',
          jugar: async (accion) => {
            const r = await jugar(sala.partida, accion);
            return r.ok ? r.valor : r.error;
          },
          escuchar: (alCambiar) => escucharVista(sala.partida, (vista) => alCambiar(vista)),
          reclamarTiempo: () => reclamarTiempo(sala.partida),
          abrirCanal: (alRecibir, alCambiarConectados) => canalDeSala(sala.partida, alRecibir, alCambiarConectados),
          abandonar: () => abandonarSala(sala.partida),
          reclamarAusencia: () => reclamarAusencia(sala.partida),
          // Revancha: el que la pide crea la sala nueva (con la misma configuración) y le manda el
          // código al otro por el canal; el otro, si acepta, entra con ese código.
          pedirRevancha: (enviar) => {
            setRival(null);
            setEstado({ tipo: 'trabajando', texto: 'Armando la revancha…' });
            void crearSala(estado.vista.config).then((r) => {
              if (!r.ok) return setEstado({ tipo: 'elegir', error: r.error });
              enviar({ tipo: 'revancha', codigo: r.valor.codigo });
              seguirSala(r.valor);
            });
          },
          aceptarRevancha: (codigo) => {
            setRival(null);
            void entrarConCodigo(codigo);
          },
        }}
      />
    );
  }

  return (
    <main className="pantalla online">
      <div className="encabezado">
        <h1>Jugar online</h1>
        <button className="enlace" onClick={onVolver}>
          Volver
        </button>
      </div>

      <section className="cartel" aria-live="polite">
        {estado.tipo === 'conectando' && <p>Conectando con el servidor…</p>}
        {estado.tipo === 'trabajando' && <p>{estado.texto}</p>}

        {estado.tipo === 'elegir' && (
          <>
            <p className="estado-online listo">Conectado</p>
            <p>Creá una sala y mandale el link a un amigo, o entrá con el código que te pasaron.</p>
            {estado.error && <p className="error-online">{estado.error}</p>}
          </>
        )}

        {estado.tipo === 'esperando' && (
          <>
            <p className="nota">Código de la sala</p>
            <p className="codigo-sala">{estado.sala.codigo}</p>
            <p>Esperando a tu amigo… Mandale el link o decile el código.</p>
            <p className="link-sala">{linkDeSala(estado.sala.codigo)}</p>
          </>
        )}

        {estado.tipo === 'jugando' && (
          <>
            <p className="estado-online listo">¡Están los dos!</p>
            <p>
              La partida ya corre en el servidor: {estado.vista.jugadorMano === estado.vista.yo ? 'sos mano' : 'sos pie'} y
              tenés {estado.vista.misCartas.length} cartas. La mesa online llega en la próxima etapa.
            </p>
            <p className="nota">Sala {estado.sala.codigo}</p>
          </>
        )}

        {estado.tipo === 'dormido' && (
          <>
            <p className="estado-online dormido">El servidor está dormido</p>
            <p>
              Cuando nadie juega online por unos días, el servidor se duerme para ahorrar. Puede tardar un rato en
              despertarse. Mientras tanto, el juego contra la máquina anda igual.
            </p>
          </>
        )}
        {estado.tipo === 'sinConfigurar' && (
          <>
            <p className="estado-online dormido">El online no está configurado</p>
            <p>Esta versión del juego no tiene servidor. El juego contra la máquina anda igual.</p>
          </>
        )}
        {estado.tipo === 'anonimoApagado' && (
          <>
            <p className="estado-online dormido">No se puede entrar sin registrarse</p>
            <p>El servidor tiene apagada la entrada sin registro. Hay que activarla en Supabase.</p>
          </>
        )}
        {estado.tipo === 'error' && (
          <>
            <p className="estado-online dormido">No se pudo conectar</p>
            <p className="nota">{estado.detalle}</p>
          </>
        )}
      </section>

      {estado.tipo === 'elegir' && (
        <div className="botones-pantalla">
          <fieldset className="opciones-sala">
            <legend>Cómo se juega</legend>
            <div className="fila-opciones">
              {([15, 30] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  className="boton"
                  aria-pressed={configSala.puntosPorChico === n}
                  onClick={() => setConfigSala({ ...configSala, puntosPorChico: n })}
                >
                  A {n}
                </button>
              ))}
              <button
                type="button"
                className="boton"
                aria-pressed={configSala.conFlor}
                onClick={() => setConfigSala({ ...configSala, conFlor: !configSala.conFlor })}
              >
                {configSala.conFlor ? 'Con flor' : 'Sin flor'}
              </button>
            </div>
          </fieldset>
          <button className="boton principal" onClick={() => void crear()}>
            Crear sala
          </button>
          <form
            className="entrar-codigo"
            onSubmit={(e) => {
              e.preventDefault();
              if (normalizarCodigo(codigo).length === 5) void entrarConCodigo(codigo);
            }}
          >
            <label htmlFor="codigo-sala">¿Te pasaron un código?</label>
            <div className="fila-codigo">
              <input
                id="codigo-sala"
                value={codigo}
                onChange={(e) => setCodigo(normalizarCodigo(e.target.value))}
                placeholder="K7MPX"
                autoCapitalize="characters"
                autoComplete="off"
                inputMode="text"
                maxLength={5}
              />
              <button className="boton" type="submit" disabled={normalizarCodigo(codigo).length !== 5}>
                Entrar
              </button>
            </div>
          </form>
        </div>
      )}

      {estado.tipo === 'esperando' && (
        <div className="botones-pantalla">
          <a
            className="boton principal"
            href={`https://wa.me/?text=${encodeURIComponent(`¿Jugamos un truco? Entrá acá: ${linkDeSala(estado.sala.codigo)} (código ${estado.sala.codigo})`)}`}
            target="_blank"
            rel="noreferrer"
          >
            Mandar por WhatsApp
          </a>
          <button className="boton" onClick={() => void copiar(linkDeSala(estado.sala.codigo))}>
            {copiado ? '¡Copiado!' : 'Copiar el link'}
          </button>
          <button className="enlace" onClick={salirDeLaSala}>
            Cancelar la sala
          </button>
        </div>
      )}

      {estado.tipo === 'jugando' && (
        <div className="botones-pantalla">
          <button className="enlace" onClick={salirDeLaSala}>
            Salir de la sala
          </button>
        </div>
      )}

      {['dormido', 'sinConfigurar', 'anonimoApagado', 'error'].includes(estado.tipo) && (
        <div className="botones-pantalla">
          <button className="boton principal" onClick={() => void conectar()}>
            Reintentar
          </button>
          <button className="boton" onClick={onJugarContraLaMaquina}>
            Jugar contra la máquina
          </button>
        </div>
      )}
    </main>
  );
}
