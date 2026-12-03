// Amigo robot para probar el online sin un segundo celular:
//
//   npm run servidor:robot -- CODIGO
//   npm run servidor:robot -- CODIGO --colgado   (entra y nunca juega: para probar el reloj)
//   npm run servidor:robot -- CODIGO --se-va 15   (a los 15 s toca "Salir": el otro gana al instante)
//   npm run servidor:robot -- CODIGO --corta 15   (a los 15 s se le corta la conexión de golpe)
//
// Entra a la sala con ese código, se presenta como "Robot" (el Boxeador) y juega solo cuando le
// toca (carta más baja, quiere todo, reparte), durante 5 minutos. Sirve para probar la mesa online.
import { createClient } from '@supabase/supabase-js';

const codigo = process.argv[2];
const colgado = process.argv.includes('--colgado');
const segundosDe = (bandera) => {
  const i = process.argv.indexOf(bandera);
  return i >= 0 ? Number(process.argv[i + 1] ?? 15) : null;
};
const seVa = segundosDe('--se-va');
const corta = segundosDe('--corta');
if (!codigo) {
  console.error('Decime el código de la sala: npm run servidor:robot -- K7MPX');
  process.exit(1);
}
const cli = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
await cli.auth.signInAnonymously();
const { data: partida } = await cli.rpc('buscar_sala', { p_codigo: codigo });
if (!partida) {
  console.error('No hay una sala esperando con ese código.');
  process.exit(1);
}
const { data: unido, error } = await cli.functions.invoke('partida', { body: { tipo: 'unirse', partida } });
if (error) {
  console.error('No pude entrar:', error.message);
  process.exit(1);
}
await cli.rpc('presentarme', { p_partida: partida, p_nombre: 'Robot', p_retrato: 'boxeador' });
console.log(`Robot sentado en la silla ${unido.silla}. ${colgado ? 'No voy a jugar nunca (colgado).' : 'Juego solo durante 5 minutos.'}`);
if (colgado) process.exit(0);

// Canal de la sala: saluda con una frase rápida y anota lo que le manden (frases, versos, revancha).
const canal = cli.channel(`sala-${partida}`, { config: { broadcast: { self: false } } });
canal.on('broadcast', { event: 'mensaje' }, ({ payload }) => console.log('Robot recibió:', JSON.stringify(payload)));
await new Promise((listo) => canal.subscribe((e) => e === 'SUBSCRIBED' && listo()));
await canal.track({ en: Date.now() }); // se anuncia en la sala, como la app
if (seVa !== null) {
  setTimeout(async () => {
    await canal.send({ type: 'broadcast', event: 'mensaje', payload: { tipo: 'meVoy' } });
    await cli.functions.invoke('partida', { body: { tipo: 'abandonar', partida } });
    console.log('Robot: me fui de la partida (Salir).');
    process.exit(0);
  }, seVa * 1000);
}
if (corta !== null) {
  setTimeout(() => {
    console.log('Robot: se me cortó la conexión.');
    process.exit(0);
  }, corta * 1000);
}
setTimeout(() => void canal.send({ type: 'broadcast', event: 'mensaje', payload: { tipo: 'frase', texto: '¡Dale que va!' } }), 4000);

const jerarquia = (c) => {
  if (c.numero === 1 && c.palo === 'espada') return 14;
  if (c.numero === 1 && c.palo === 'basto') return 13;
  if (c.numero === 7 && c.palo === 'espada') return 12;
  if (c.numero === 7 && c.palo === 'oro') return 11;
  return { 3: 10, 2: 9, 1: 8, 12: 7, 11: 6, 10: 5, 7: 4, 6: 3, 5: 2, 4: 1 }[c.numero];
};
function elegir(v) {
  const a = v.acciones;
  if (v.fase === 'manoTerminada') return a.find((x) => x.tipo === 'repartir');
  const cartas = a.filter((x) => x.tipo === 'jugarCarta').sort((x, y) => jerarquia(x.carta) - jerarquia(y.carta));
  return a.find((x) => x.tipo === 'quiero') ?? a.find((x) => x.tipo === 'sonBuenas') ?? cartas[0] ?? a.find((x) => x.tipo === 'declararEnvido') ?? a[0];
}

const fin = Date.now() + 5 * 60 * 1000;
let ultimaVersion = -1;
while (Date.now() < fin) {
  const { data } = await cli.from('vistas').select('vista, version').eq('partida_id', partida).maybeSingle();
  if (data && data.version !== ultimaVersion) {
    const v = data.vista;
    const toca = v.actua === v.yo || (v.fase === 'manoTerminada' && v.acciones.some((x) => x.tipo === 'repartir'));
    if (v.fase === 'partidoTerminado') {
      console.log('Terminó el partido.');
      break;
    }
    if (toca) {
      await new Promise((r) => setTimeout(r, 1200));
      const accion = elegir(v);
      const r = await cli.functions.invoke('partida', { body: { tipo: 'jugar', partida, accion } });
      console.log(`Robot: ${accion.tipo}${accion.carta ? ` ${accion.carta.numero} de ${accion.carta.palo}` : ''}${r.error ? ' (rechazada)' : ''}`);
    } else ultimaVersion = data.version;
  }
  await new Promise((r) => setTimeout(r, 700));
}
process.exit(0);
