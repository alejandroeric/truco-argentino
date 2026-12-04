// Seguridad de las cuentas (Fase 5e) contra el servidor REAL:
//   npm run servidor:cuentas
// Sin sesión o con sesión anónima (la del online) no se puede leer ni escribir ninguna cuenta.
import { createClient } from '@supabase/supabase-js';

const URL = process.env.VITE_SUPABASE_URL;
const CLAVE = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
let fallas = 0;
const chequear = (ok, texto) => {
  console.log(`${ok ? '✓' : '✗'} ${texto}`);
  if (!ok) fallas++;
};
const perfil = { nombre: 'Intruso', retrato: 'tanguero', reverso: 'reverso3', creado: new Date().toISOString(), estadisticas: {} };

const sinSesion = createClient(URL, CLAVE, { auth: { persistSession: false } });
const leer0 = await sinSesion.from('cuentas').select('*');
chequear(leer0.error !== null || leer0.data.length === 0, 'sin sesión no se ve ninguna cuenta');

const anonimo = createClient(URL, CLAVE, { auth: { persistSession: false } });
const { data: a } = await anonimo.auth.signInAnonymously();
const leer1 = await anonimo.from('cuentas').select('*');
chequear(!leer1.error && leer1.data.length === 0, 'una sesión anónima no ve ninguna cuenta');
const escribir = await anonimo.from('cuentas').insert({ usuario: a.user.id, perfil });
chequear(escribir.error !== null, `una sesión anónima no puede crear una cuenta (${escribir.error?.code})`);
const ajena = await anonimo.from('cuentas').insert({ usuario: '00000000-0000-0000-0000-000000000000', perfil });
chequear(ajena.error !== null, 'nadie puede escribir la cuenta de otro');

console.log(fallas === 0 ? '\nTodo bien.' : `\n${fallas} falla(s).`);
process.exit(fallas === 0 ? 0 : 1);
