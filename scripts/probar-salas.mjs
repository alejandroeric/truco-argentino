// Prueba de las salas y el tiempo real contra el servidor REAL de Supabase (Fase 5c):
//
//   npm run servidor:salas
//
// A crea una sala y escucha; B entra con el código; C (intruso) escucha la misma partida.
// Comprueba que A se entera al instante de que B se sentó y de sus jugadas, y que C no recibe nada.
import { createClient } from '@supabase/supabase-js';

const URL = process.env.VITE_SUPABASE_URL;
const CLAVE = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
let fallas = 0;
const chequear = (ok, texto) => {
  console.log(`${ok ? '✓' : '✗'} ${texto}`);
  if (!ok) fallas++;
};
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function jugador() {
  const cli = createClient(URL, CLAVE, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await cli.auth.signInAnonymously();
  if (error) throw new Error(error.message);
  return cli;
}
async function pedir(cli, pedido) {
  const { data, error } = await cli.functions.invoke('partida', { body: pedido });
  return error ? { error: (await error.context?.json?.().catch(() => null))?.error ?? error.message } : data;
}
function escuchar(cli, partida, eventos) {
  return new Promise((listo) => {
    const canal = cli
      .channel(`prueba-${Math.random()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vistas', filter: `partida_id=eq.${partida}` }, (c) =>
        eventos.push({ t: Date.now(), silla: c.new?.silla, version: c.new?.version }),
      )
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'partidas', filter: `id=eq.${partida}` }, (c) =>
        eventos.push({ t: Date.now(), silla: 0, partida: c.new?.estado }),
      )
      .subscribe((estado) => estado === 'SUBSCRIBED' && listo(canal));
  });
}

const A = await jugador();
const B = await jugador();
const C = await jugador();

const creada = await pedir(A, { tipo: 'crear', config: { puntosPorChico: 30, conFlor: false } });
const { data: fila } = await A.from('partidas').select('codigo').eq('id', creada.partida).single();
const codigo = fila?.codigo ?? '';
chequear(/^[2-9A-HJKMNP-Z]{5}$/.test(codigo), `la sala tiene un código corto: ${codigo}`);

const deA = [];
const deC = [];
await escuchar(A, creada.partida, deA);
await escuchar(C, creada.partida, deC);

chequear((await A.rpc('buscar_sala', { p_codigo: 'ZZZZZ' })).data === null, 'un código inventado no encuentra nada');
const { data: encontrada } = await B.rpc('buscar_sala', { p_codigo: codigo.toLowerCase() + ' ' });
chequear(encontrada === creada.partida, 'B encuentra la sala con el código (aunque lo escriba en minúscula y con espacios)');
const t0 = Date.now();
const unido = await pedir(B, { tipo: 'unirse', partida: encontrada });
chequear(unido.silla === 1, 'B se sienta en la silla 1');
await esperar(3000);
chequear(deA.length > 0, `A se enteró al instante de que empezó la partida (${deA.length ? deA[0].t - t0 + ' ms' : 'no llegó'})`);
chequear(deA.every((e) => e.silla === 0 || e.silla === undefined), 'A solo recibe cambios de SU vista');
chequear((await C.rpc('buscar_sala', { p_codigo: codigo })).data === null, 'con la sala llena, el código ya no sirve para entrar');

// Una jugada de quien actúa: el otro se entera al instante.
const { data: vA } = await A.from('vistas').select('vista, version').eq('partida_id', creada.partida).single();
const actua = vA.vista.actua;
const quien = actua === 0 ? A : B;
const { data: vq } = await quien.from('vistas').select('vista').eq('partida_id', creada.partida).single();
const antes = deA.length;
const t1 = Date.now();
const r = await pedir(quien, { tipo: 'jugar', partida: creada.partida, accion: vq.vista.acciones.find((a) => a.tipo === 'jugarCarta') });
chequear(!!r.vista, 'la jugada se aceptó');
await esperar(3000);
chequear(deA.length > antes, `A se enteró de la jugada al instante (${deA.length > antes ? deA[deA.length - 1].t - t1 + ' ms' : 'no llegó'})`);
chequear(deC.length === 0, 'C (intruso) no recibió ningún cambio de la partida ajena');

await Promise.all([A, B, C].map((c) => c.removeAllChannels()));
console.log(fallas === 0 ? '\nTodo bien.' : `\n${fallas} falla(s).`);
process.exit(fallas === 0 ? 0 : 1);
