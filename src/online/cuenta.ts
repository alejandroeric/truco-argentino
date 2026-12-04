// Fase 5e: cuenta optativa con código por mail. Supabase manda un código de 6 números; al
// confirmarlo, este navegador queda con la sesión de esa cuenta (y el online la usa igual que la
// anónima). El jugador se guarda en la tabla "cuentas", que solo deja leer y escribir la propia.
import { supabase } from './conexion';
import { desdeNube, type PerfilNube } from '../perfil/nube';

export type Resultado<T> = { ok: true; valor: T } | { ok: false; error: string };

export function mailValido(texto: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(texto.trim());
}

function traducir(mensaje: string): string {
  const m = mensaje.toLowerCase();
  if (m.includes('rate limit') || m.includes('security purposes')) return 'Se pidieron muchos códigos seguidos. Esperá un rato y probá de nuevo.';
  if (m.includes('expired') || m.includes('invalid')) return 'El código no es correcto o ya venció. Pedí uno nuevo.';
  if (m.includes('fetch') || m.includes('network')) return 'No hay conexión. Probá de nuevo con internet.';
  return 'No se pudo hablar con el servidor. Probá de nuevo en un rato.';
}

/** Manda el código al mail (si la cuenta no existe, se crea). */
export async function pedirCodigo(email: string, cli = supabase()): Promise<Resultado<null>> {
  if (!cli) return { ok: false, error: 'La nube no está configurada' };
  const { error } = await cli.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
  return error ? { ok: false, error: traducir(error.message) } : { ok: true, valor: null };
}

/** Confirma el código: desde ahora este navegador está en esa cuenta. */
export async function confirmarCodigo(email: string, codigo: string, cli = supabase()): Promise<Resultado<{ email: string; usuario: string }>> {
  if (!cli) return { ok: false, error: 'La nube no está configurada' };
  const { data, error } = await cli.auth.verifyOtp({ email: email.trim(), token: codigo.replace(/\D/g, ''), type: 'email' });
  if (error || !data.user) return { ok: false, error: traducir(error?.message ?? 'invalid') };
  return { ok: true, valor: { email: data.user.email ?? email.trim(), usuario: data.user.id } };
}

/** La cuenta con la que está este navegador (null si no hay o si es anónima). */
export async function cuentaActual(cli = supabase()): Promise<{ email: string; usuario: string } | null> {
  if (!cli) return null;
  const { data } = await cli.auth.getSession();
  const u = data.session?.user;
  return u && !u.is_anonymous && u.email ? { email: u.email, usuario: u.id } : null;
}

/** El jugador guardado en la cuenta (null si todavía no guardó ninguno). */
export async function bajarJugador(cli = supabase()): Promise<Resultado<PerfilNube | null>> {
  const yo = await cuentaActual(cli);
  if (!cli || !yo) return { ok: false, error: 'No estás en tu cuenta' };
  const { data, error } = await cli.from('cuentas').select('perfil').eq('usuario', yo.usuario).maybeSingle();
  if (error) return { ok: false, error: traducir(error.message) };
  return { ok: true, valor: data ? desdeNube(data.perfil) : null };
}

/** Sube el jugador; solo si este navegador está en ESA cuenta (si no, no hace nada). */
export async function subirJugador(perfil: PerfilNube, usuario: string, cli = supabase()): Promise<boolean> {
  const yo = await cuentaActual(cli);
  if (!cli || yo?.usuario !== usuario) return false;
  const { error } = await cli.from('cuentas').upsert({ usuario, perfil, actualizada: new Date().toISOString() });
  return !error;
}

/** Sale de la cuenta en este navegador (para el online, después se entra como anónimo otra vez). */
export async function salirDeLaCuenta(cli = supabase()): Promise<void> {
  await cli?.auth.signOut();
}
