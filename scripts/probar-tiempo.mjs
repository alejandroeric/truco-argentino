// Prueba del reloj del online contra el servidor REAL (Fase 5d), tarda unos 35 segundos:
//
//   npm run servidor:tiempo
//
// A y B se sientan. Al que le toca no juega: reclamar antes de los 30 s no hace nada; después de
// los 30 s el servidor juega por él (se va al mazo) y la mano termina.
import { createClient } from '@supabase/supabase-js';

const URL = process.env.VITE_SUPABASE_URL;
const CLAVE = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
let fallas = 0;
const chequear = (ok, texto) => {
  console.log(`${ok ? '✓' : '✗'} ${texto}`);
  if (!ok) fallas++;
};
async function jugador() {
  const cli = createClient(URL, CLAVE, { auth: { persistSession: false, autoRefreshToken: false } });
  await cli.auth.signInAnonymously();
  return cli;
}
async function pedir(cli, pedido) {
  const { data, error } = await cli.functions.invoke('partida', { body: pedido });
  if (!error) return { estado: 200, cuerpo: data };
  return { estado: error.context?.status ?? 0, cuerpo: await error.context?.json?.().catch(() => null) };
}
const vista = async (cli, partida) => (await cli.from('vistas').select('vista').eq('partida_id', partida).single()).data.vista;

const A = await jugador();
const B = await jugador();
const { cuerpo: c } = await pedir(A, { tipo: 'crear', config: { puntosPorChico: 30, conFlor: false } });
await pedir(B, { tipo: 'unirse', partida: c.partida });
const v0 = await vista(A, c.partida);
const [esperaElQue, noJuega] = v0.actua === 0 ? [B, A] : [A, B];

const temprano = await pedir(esperaElQue, { tipo: 'reclamar', partida: c.partida });
chequear(temprano.estado === 409, `reclamar antes de los 30 s no hace nada ("${temprano.cuerpo?.error}")`);
chequear((await pedir(noJuega, { tipo: 'reclamar', partida: c.partida })).estado === 409, 'el que tiene que jugar no puede reclamarse a sí mismo');

console.log('… esperando 31 segundos');
await new Promise((r) => setTimeout(r, 31_000));
const tarde = await pedir(esperaElQue, { tipo: 'reclamar', partida: c.partida });
chequear(tarde.estado === 200 && tarde.cuerpo?.abandono === false, 'a los 30 s el servidor juega por el que no responde');
const v1 = await vista(esperaElQue, c.partida);
const ultima = v1.historial[v1.historial.length - 1];
chequear(v1.fase === 'manoTerminada' && ultima?.accion?.tipo === 'irseAlMazo', 'se fue al mazo por tiempo y la mano terminó');
chequear(v1.resumen?.anotados.some((n) => n > 0), 'los puntos se los lleva el que esperaba');

console.log(fallas === 0 ? '\nTodo bien.' : `\n${fallas} falla(s).`);
process.exit(fallas === 0 ? 0 : 1);
