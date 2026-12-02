// Empaqueta el motor de reglas (src/motor) en un solo archivo JavaScript para la función del
// servidor (Supabase Edge Function, que corre en Deno). Así el online usa EXACTAMENTE las mismas
// reglas que el juego contra la máquina.
//
//   npm run servidor:motor
//
// Correrlo cada vez que cambia el motor, antes de publicar la función.
import { rolldown } from 'rolldown';

const salida = 'supabase/functions/partida/motor.js';
const paquete = await rolldown({ input: 'src/motor/index.ts', platform: 'neutral' });
await paquete.write({
  file: salida,
  format: 'esm',
  // Comprimido: la función se publica mandando el archivo entero, y así pesa menos de la mitad.
  minify: true,
  banner: '// GENERADO por scripts/empaquetar-motor.mjs desde src/motor. No editar a mano.',
});
await paquete.close();
console.log(`Motor empaquetado en ${salida}`);
