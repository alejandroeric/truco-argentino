// "Jugar online" (Fase 5a): se conecta con el servidor y entra sin registrarse. Las salas para
// invitar a un amigo llegan en la 5c; por ahora muestra el estado de la conexión.
import { useCallback, useEffect, useState } from 'react';
import { consultarServidor, entrarSinRegistro, type ResultadoEntrada } from '../online/conexion';

type Estado =
  | { tipo: 'conectando' }
  | { tipo: 'listo'; idJugador: string }
  | { tipo: 'dormido' }
  | { tipo: 'sinConfigurar' }
  | { tipo: 'anonimoApagado' }
  | { tipo: 'error'; detalle: string };

function desdeEntrada(r: ResultadoEntrada): Estado {
  if (r.ok) return { tipo: 'listo', idJugador: r.idJugador };
  if (r.motivo === 'error') return { tipo: 'error', detalle: r.detalle ?? '' };
  return { tipo: r.motivo };
}

export function Online({ onVolver, onJugarContraLaMaquina }: { onVolver: () => void; onJugarContraLaMaquina: () => void }) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'conectando' });

  const conectar = useCallback(async () => {
    setEstado({ tipo: 'conectando' });
    const servidor = await consultarServidor();
    if (servidor !== 'despierto') {
      setEstado({ tipo: servidor });
      return;
    }
    setEstado(desdeEntrada(await entrarSinRegistro()));
  }, []);

  useEffect(() => {
    void conectar();
  }, [conectar]);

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

        {estado.tipo === 'listo' && (
          <>
            <p className="estado-online listo">Conectado</p>
            <p>
              Entraste sin registrarte. Muy pronto vas a poder crear una sala y mandarle el link a un amigo para jugar.
            </p>
            <p className="nota">Tu número de jugador: {estado.idJugador.slice(0, 8)}</p>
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

      {estado.tipo !== 'conectando' && estado.tipo !== 'listo' && (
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
