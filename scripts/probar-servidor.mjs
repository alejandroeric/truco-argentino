// Prueba del online contra el servidor REAL de Supabase (Fase 5b). No corre con los tests comunes
// porque necesita internet y el proyecto despierto:
//
//   npm run servidor:probar
//
// Crea tres jugadores anónimos: A y B juegan una mano completa; C es un intruso. Además de jugar,
// intenta todas las trampas: ver las cartas del otro, leer el partido secreto, escribir directo en
// las tablas, jugar fuera de turno, jugar una carta que no tiene, mandar basura.
import { createClient } from '@supabase/supabase-js';

const URL = process.env.VITE_SUPABASE_URL;
const CLAVE = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!URL || !CLAVE) {
  console.error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_PUBLISHABLE_KEY en el .env');
  process.exit(1);
}

let fallas = 0;
function chequear(condicion, texto) {
  console.log(`${condicion ? '✓' : '✗'} ${texto}`);
  if (!condicion) fallas++;
}

async function jugador() {
  const cli = createClient(URL, CLAVE, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await cli.auth.signInAnonymously();
  if (error) throw new Error(`No se pudo entrar sin registro: ${error.message}`);
  return cli;
}

/** Llama a la función "partida". Devuelve { estado, cuerpo }. */
async function pedir(cli, pedido) {
  const { data: s } = await cli.auth.getSession();
  const r = await fetch(`${URL}/functions/v1/partida`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${s.session.access_token}`, apikey: CLAVE, 'Content-Type': 'application/json' },
    body: JSON.stringify(pedido),
  });
  return { estado: r.status, cuerpo: await r.json().catch(() => null) };
}

async function miVista(cli, partida) {
  const { data } = await cli.from('vistas').select('silla, vista, version').eq('partida_id', partida);
  return data ?? [];
}

const A = await jugador();
const B = await jugador();
const C = await jugador();

// --- Crear y sentarse ---
const creada = await pedir(A, { tipo: 'crear', config: { puntosPorChico: 30, conFlor: false } });
chequear(creada.estado === 200 && creada.cuerpo.silla === 0, 'A crea la partida y queda en la silla 0');
const id = creada.cuerpo.partida;
chequear((await pedir(A, { tipo: 'crear', config: { puntosPorChico: 99, conFlor: false } })).estado === 400, 'una configuración inventada se rechaza');
chequear((await pedir(C, { tipo: 'jugar', partida: id, accion: { tipo: 'irseAlMazo' } })).estado === 403, 'C (intruso) no puede jugar en una partida ajena');
const unido = await pedir(B, { tipo: 'unirse', partida: id });
chequear(unido.estado === 200 && unido.cuerpo.silla === 1, 'B se une y queda en la silla 1');
chequear((await pedir(C, { tipo: 'unirse', partida: id })).estado === 409, 'C no puede sentarse: la partida está completa');

// --- Cada uno ve solo lo suyo ---
const vA = await miVista(A, id);
const vB = await miVista(B, id);
chequear(vA.length === 1 && vA[0].silla === 0, 'A ve solo su vista (silla 0), no la de B');
chequear(vB.length === 1 && vB[0].silla === 1, 'B ve solo su vista (silla 1), no la de A');
chequear(vA[0]?.vista.misCartas.length === 3 && vB[0]?.vista.misCartas.length === 3, 'cada uno tiene sus 3 cartas');
const cartasA = new Set(vA[0].vista.misCartas.map((c) => `${c.numero}-${c.palo}`));
chequear(!vB[0].vista.misCartas.some((c) => cartasA.has(`${c.numero}-${c.palo}`)), 'no comparten cartas');
chequear(!JSON.stringify(vB[0].vista).includes('"rng"'), 'la vista no trae la semilla de la mezcla');
chequear((await miVista(C, id)).length === 0, 'C no ve ninguna vista de esa partida');
const { data: filasC } = await C.from('partidas').select('id').eq('id', id);
chequear((filasC ?? []).length === 0, 'C no ve la partida');

// --- Lo secreto y la escritura directa ---
const { data: secreto, error: errSecreto } = await A.from('partidas_secreto').select('*');
chequear(errSecreto !== null || (secreto ?? []).length === 0, 'nadie puede leer el partido secreto (cartas de los dos)');
const { error: errInsert } = await A.from('vistas').insert({ partida_id: id, silla: 0, jugador: (await A.auth.getUser()).data.user.id, vista: {}, version: 99 });
chequear(errInsert !== null, 'no se puede escribir una vista directo');
const { data: cambiada } = await A.from('partidas').update({ estado: 'terminada' }).eq('id', id).select();
chequear((cambiada ?? []).length === 0, 'no se puede cambiar la partida directo');
const { error: errRpc } = await A.rpc('guardar_jugada', { p_partida: id, p_version_esperada: 1, p_estado: {}, p_estado_partida: 'jugando', p_vista0: {}, p_vista1: {} });
chequear(errRpc !== null, 'no se puede llamar al guardado del servidor');

// --- Jugadas inválidas ---
const actua = vA[0].vista.actua; // 0 o 1
const [elQueActua, elOtro] = actua === 0 ? [A, B] : [B, A];
chequear((await pedir(elOtro, { tipo: 'jugar', partida: id, accion: { tipo: 'irseAlMazo' } })).estado === 400, 'jugar fuera de turno se rechaza');
const ajena = (actua === 0 ? vB : vA)[0].vista.misCartas[0];
chequear((await pedir(elQueActua, { tipo: 'jugar', partida: id, accion: { tipo: 'jugarCarta', carta: ajena } })).estado === 400, 'jugar una carta del otro se rechaza');
chequear((await pedir(elQueActua, { tipo: 'jugar', partida: id, accion: { tipo: 'jugarCarta' } })).estado === 400, 'una jugada mal armada se rechaza');
chequear((await pedir(elQueActua, { tipo: 'jugar', partida: id, accion: 'basura' })).estado === 400, 'basura se rechaza');

// --- Una mano completa jugando cartas ---
let pasos = 0;
let ultima = null;
for (; pasos < 20; pasos++) {
  const [va] = await miVista(A, id);
  const v = va.vista;
  if (v.fase === 'manoTerminada' || v.fase === 'partidoTerminado') break;
  const quien = v.actua === 0 ? A : B;
  const [vq] = await miVista(quien, id);
  const carta = vq.vista.acciones.find((a) => a.tipo === 'jugarCarta');
  const accion = carta ? { ...carta, extra: 'esto no tiene que quedar guardado' } : vq.vista.acciones[0];
  ultima = await pedir(quien, { tipo: 'jugar', partida: id, accion });
  if (ultima.estado !== 200) break;
}
chequear(ultima?.estado === 200, 'todas las jugadas legales se aceptaron');
const [finA] = await miVista(A, id);
const [finB] = await miVista(B, id);
chequear(finA.vista.fase === 'manoTerminada', `la mano terminó (en ${pasos} jugadas)`);
chequear(finA.version === finB.version, 'los dos ven la misma versión del partido');
const anotados = finA.vista.resumen.anotados;
chequear(anotados[0] + anotados[1] > 0, `se anotaron puntos: ${anotados[0]} a ${anotados[1]}`);
chequear(!JSON.stringify(finB.vista.historial).includes('esto no tiene que quedar guardado'), 'los datos de más que mandó un jugador no quedaron guardados');

console.log(fallas === 0 ? '\nTodo bien.' : `\n${fallas} falla(s).`);
process.exit(fallas === 0 ? 0 : 1);
