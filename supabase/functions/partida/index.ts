// Función del servidor para el online (Fase 5b). Corre en Supabase (Deno) con el MISMO motor de
// reglas que el juego contra la máquina (motor.js, generado con `npm run servidor:motor`).
//
// Pedidos (POST, JSON, con la sesión del jugador en Authorization):
//   { tipo: 'crear', config }              → crea la partida; vos te sentás en la silla 0
//   { tipo: 'unirse', partida }            → te sentás en la silla 1; el servidor mezcla y reparte
//   { tipo: 'jugar', partida, accion }     → valida la jugada con el motor y la guarda
//
// El partido completo (cartas de los dos y semilla) queda en partidas_secreto, que solo se lee con
// la service role (que Supabase le da a esta función y nunca sale del servidor). A cada jugador se
// le guarda solo su vista: lo que ve desde su silla.
import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import { accionesLegales, aplicarAccion, crearPartido, mismaAccion, semillaSegura, vistaDelJugador } from './motor.js';

type Jugador = 0 | 1;
const CABECERAS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

function responder(estado: number, cuerpo: unknown): Response {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: CABECERAS });
}

const servidor = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

/** Configuraciones permitidas: las mismas que ofrece el juego. */
function configValida(c: unknown): { puntosPorChico: 15 | 30; conFlor: boolean } | null {
  if (typeof c !== 'object' || c === null) return null;
  const { puntosPorChico, conFlor } = c as Record<string, unknown>;
  if ((puntosPorChico !== 15 && puntosPorChico !== 30) || typeof conFlor !== 'boolean') return null;
  return { puntosPorChico, conFlor };
}

// deno-lint-ignore no-explicit-any
async function guardar(partida: string, version: number, p: any, estadoPartida: string): Promise<boolean> {
  const { data, error } = await servidor.rpc('guardar_jugada', {
    p_partida: partida,
    p_version_esperada: version,
    p_estado: p,
    p_estado_partida: estadoPartida,
    p_vista0: vistaDelJugador(p, 0),
    p_vista1: vistaDelJugador(p, 1),
  });
  if (error) throw new Error(error.message);
  return data === true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CABECERAS });
  if (req.method !== 'POST') return responder(405, { error: 'Solo POST' });

  // Quién pide: la sesión del jugador (anónima o con cuenta).
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: usuario } = await servidor.auth.getUser(token);
  const yo = usuario.user?.id;
  if (!yo) return responder(401, { error: 'Sin sesión' });

  // deno-lint-ignore no-explicit-any
  let pedido: any;
  try {
    pedido = await req.json();
  } catch {
    return responder(400, { error: 'Pedido inválido' });
  }

  try {
    if (pedido.tipo === 'crear') {
      const config = configValida(pedido.config);
      if (!config) return responder(400, { error: 'Configuración inválida' });
      const { data, error } = await servidor.from('partidas').insert({ jugador0: yo, config }).select('id').single();
      if (error) throw new Error(error.message);
      return responder(200, { partida: data.id, silla: 0 });
    }

    const id = typeof pedido.partida === 'string' ? pedido.partida : '';
    const { data: fila } = await servidor.from('partidas').select('*').eq('id', id).maybeSingle();
    if (!fila) return responder(404, { error: 'No existe esa partida' });

    if (pedido.tipo === 'unirse') {
      if (fila.jugador0 === yo || fila.jugador1 === yo) return responder(200, { partida: id, silla: fila.jugador0 === yo ? 0 : 1 });
      if (fila.jugador1 !== null || fila.estado !== 'esperando') return responder(409, { error: 'La partida ya está completa' });
      // Me siento solo si la silla sigue libre (si dos se quieren sentar a la vez, entra uno).
      const { data: sentado } = await servidor
        .from('partidas')
        .update({ jugador1: yo })
        .eq('id', id)
        .is('jugador1', null)
        .select('version')
        .maybeSingle();
      if (!sentado) return responder(409, { error: 'La partida ya está completa' });
      // El servidor mezcla con una semilla segura que nadie ve.
      const p = crearPartido(fila.config, semillaSegura());
      if (!(await guardar(id, sentado.version, p, 'jugando'))) return responder(409, { error: 'Conflicto, probá de nuevo' });
      return responder(200, { partida: id, silla: 1 });
    }

    if (pedido.tipo === 'jugar') {
      const silla: Jugador | null = fila.jugador0 === yo ? 0 : fila.jugador1 === yo ? 1 : null;
      if (silla === null) return responder(403, { error: 'No jugás en esta partida' });
      if (fila.estado !== 'jugando') return responder(409, { error: 'La partida no está en juego' });
      const { data: secreto } = await servidor.from('partidas_secreto').select('estado').eq('partida_id', id).single();
      // El motor decide si la jugada vale: turno, acción permitida, cartas que tenés. Se usa la copia
      // del motor (no lo que mandó el jugador), así nadie puede colar datos de más en el historial.
      const legal = accionesLegales(secreto!.estado, silla).find((a) => {
        try {
          return mismaAccion(a, pedido.accion);
        } catch {
          return false;
        }
      });
      if (!legal) return responder(400, { error: 'Jugada no permitida' });
      const r = aplicarAccion(secreto!.estado, silla, legal);
      if (!r.ok) return responder(400, { error: 'Jugada no permitida', detalle: r.error });
      const terminada = r.partido.ganador !== null;
      if (!(await guardar(id, fila.version, r.partido, terminada ? 'terminada' : 'jugando'))) {
        return responder(409, { error: 'El otro jugó primero; actualizá y probá de nuevo' });
      }
      return responder(200, { vista: vistaDelJugador(r.partido, silla) });
    }

    return responder(400, { error: 'Pedido desconocido' });
  } catch (e) {
    console.error(e);
    return responder(500, { error: 'Error del servidor' });
  }
});
