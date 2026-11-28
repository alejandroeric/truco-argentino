// Genera las voces de los personajes con ElevenLabs, UNA sola vez (Fase 4d).
//
//   npm run voces -- tanguero              → muestra qué falta generar y cuántos caracteres gasta
//   npm run voces -- tanguero --muestra    → genera 3 grabaciones de prueba en muestras-voces/
//   npm run voces -- tanguero --confirmar  → genera todo lo que falta de ese personaje
//   npm run voces -- todos --confirmar     → los ocho
//
// La clave va en .env como ELEVENLABS_API_KEY=... (el .env está en .gitignore). Este script nunca
// la imprime. La voz de cada personaje se elige en scripts/voces.json (el id de una voz no es secreto).
// Necesita ffmpeg instalado para pasar el audio a .m4a mono, recortado y nivelado.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { CANTOS, grabacionesDe, NUMEROS } from '../src/sonido/guion.ts';

type IdRetrato = 'tanguero' | 'realeza' | 'boxeador' | 'boxeadora' | 'cajetilla' | 'maestra' | 'estibador' | 'cientifica';
const TODOS: IdRetrato[] = ['tanguero', 'realeza', 'boxeador', 'boxeadora', 'cajetilla', 'maestra', 'estibador', 'cientifica'];

interface ConfigVoz {
  voiceId: string;
  /** 0 a 1: más bajo = más expresiva y variable; más alto = más pareja. */
  estabilidad: number;
  /** 0 a 1: cuánto se parece a la voz original. */
  parecido: number;
  /** 0 a 1: cuánto exagera el estilo (más alto = más actuada, pero gasta más tiempo). */
  estilo: number;
  /**
   * Cantos con más fuerza (truco, retruco, vale cuatro, envido...): menos estabilidad, más estilo
   * y el texto en mayúsculas (la versión "B" que eligió Eric). Si es false, cantan con los ajustes
   * de siempre ("A"). Las frases, números y versos no cambian.
   */
  cantoFuerte?: boolean;
}

const MODELO = 'eleven_multilingual_v2'; // estable: los modelos "beta" no tienen licencia comercial
const SALIDA = 'src/sonido/archivos/voces';
const MUESTRAS = 'muestras-voces';

function salir(mensaje: string): never {
  console.error(mensaje);
  process.exit(1);
}

const args = process.argv.slice(2);
const quien = args.find((a) => !a.startsWith('--'));
const confirmar = args.includes('--confirmar');
const muestra = args.includes('--muestra');
if (!quien || (quien !== 'todos' && !TODOS.includes(quien as IdRetrato))) {
  salir(`Decime de quién: ${TODOS.join(', ')} o "todos". Ejemplo: npm run voces -- tanguero --muestra`);
}
const personajes = quien === 'todos' ? TODOS : [quien as IdRetrato];

const voces = JSON.parse(readFileSync('scripts/voces.json', 'utf8')) as Record<IdRetrato, ConfigVoz>;
const clave = process.env.ELEVENLABS_API_KEY;

/** Los cantos y los versos llevan signos de exclamación para que suenen cantados, no leídos. */
const cantados = new Set<string>([...Object.values(CANTOS)]);
const numeros = new Set<string>(Object.values(NUMEROS));
function textoParaLaVoz(texto: string, cfg: ConfigVoz): string {
  if (numeros.has(texto)) return `${texto}.`;
  if (cantados.has(texto)) return cfg.cantoFuerte ? `¡¡${texto.toUpperCase()}!!` : `¡${texto}!`;
  return texto;
}

function ajustesDeVoz(texto: string, cfg: ConfigVoz) {
  const fuerte = cfg.cantoFuerte && cantados.has(texto);
  return {
    stability: fuerte ? 0.25 : cfg.estabilidad,
    similarity_boost: cfg.parecido,
    style: fuerte ? 0.75 : cfg.estilo,
    use_speaker_boost: true,
  };
}

async function generar(cfg: ConfigVoz, texto: string, destino: string): Promise<void> {
  for (let intento = 1; ; intento++) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${cfg.voiceId}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': clave!, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({
        text: textoParaLaVoz(texto, cfg),
        model_id: MODELO,
        voice_settings: ajustesDeVoz(texto, cfg),
      }),
    });
    if (r.ok) {
      const mp3 = join(tmpdir(), `voz-${Date.now()}.mp3`);
      writeFileSync(mp3, Buffer.from(await r.arrayBuffer()));
      convertir(mp3, destino);
      rmSync(mp3);
      return;
    }
    if (r.status === 401) salir('ElevenLabs rechazó la clave (401). Revisá ELEVENLABS_API_KEY en el .env.');
    if (r.status === 429 && intento < 5) {
      await new Promise((ok) => setTimeout(ok, 2000 * intento));
      continue;
    }
    // Se muestra solo el estado y el detalle del error; nunca los encabezados (ahí va la clave).
    const detalle = (await r.text()).slice(0, 300);
    salir(`ElevenLabs respondió ${r.status} con "${texto}": ${detalle}`);
  }
}

/**
 * mp3 → m4a mono: recorta el silencio de las puntas y nivela el pico a -2 dB. El recorte deja
 * 60 ms antes y después de la voz: con un corte justo se comía el arranque de palabras cortas
 * como "¡Truco!".
 */
function convertir(mp3: string, destino: string): void {
  const punta = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.06';
  const recorte = `${punta},areverse,${punta},areverse`;
  // ffmpeg escribe la medición del volumen por la salida de errores.
  const medicion = spawnSync('ffmpeg', ['-hide_banner', '-i', mp3, '-af', `${recorte},volumedetect`, '-f', 'null', '-'], { encoding: 'utf8' });
  const pico = Number(medicion.stderr.match(/max_volume: (-?[\d.]+) dB/)?.[1] ?? 0);
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-i', mp3,
    '-af', `${recorte},volume=${(-2 - pico).toFixed(1)}dB`,
    '-ac', '1', '-ar', '44100', '-c:a', 'aac', '-b:a', '64k', destino,
  ]);
}

if (!clave && (confirmar || muestra)) {
  salir('Falta la clave. Creá un archivo .env en la carpeta del proyecto con una línea:\nELEVENLABS_API_KEY=tu-clave\n(no la pegues en el chat).');
}

let total = 0;
for (const id of personajes) {
  const cfg = voces[id];
  if (!cfg?.voiceId) {
    console.log(`${id}: todavía no tiene voz elegida en scripts/voces.json.`);
    continue;
  }
  const todas = grabacionesDe(id);

  if (muestra) {
    // Un canto, una frase y un verso, para escuchar la voz antes de gastar en todo.
    const elegidas = [todas.find((g) => g.archivo === 'canto-truco')!, todas.find((g) => g.archivo.startsWith('frase-'))!, todas.find((g) => g.archivo.startsWith('verso-'))!];
    mkdirSync(join(MUESTRAS, id), { recursive: true });
    for (const g of elegidas) await generar(cfg, g.texto, join(MUESTRAS, id, `${g.archivo}.m4a`));
    const gasto = elegidas.reduce((s, g) => s + g.texto.length, 0);
    console.log(`${id}: 3 muestras en ${MUESTRAS}/${id}/ (${gasto} caracteres).`);
    continue;
  }

  const carpeta = join(SALIDA, id);
  const faltan = todas.filter((g) => !existsSync(join(carpeta, `${g.archivo}.m4a`)));
  const caracteres = faltan.reduce((s, g) => s + g.texto.length, 0);
  total += caracteres;
  console.log(`${id}: faltan ${faltan.length} de ${todas.length} grabaciones, ${caracteres} caracteres.`);
  if (!confirmar || faltan.length === 0) continue;

  mkdirSync(carpeta, { recursive: true });
  for (const [i, g] of faltan.entries()) {
    await generar(cfg, g.texto, join(carpeta, `${g.archivo}.m4a`));
    process.stdout.write(`\r  ${i + 1}/${faltan.length}`);
  }
  console.log(`\n  ${id}: listo.`);
}
if (!muestra) {
  console.log(confirmar ? `Gastado: unos ${total} caracteres.` : `En total: ${total} caracteres. Para generarlo, agregá --confirmar.`);
}
