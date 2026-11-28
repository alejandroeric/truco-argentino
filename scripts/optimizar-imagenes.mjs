// Convierte el arte original de Eric (PNG de ~3 MB) a WebP livianos en varios tamaños.
// Los originales (en arte/) no se tocan. Uso: npm run imagenes
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const RAIZ = process.cwd();
const SALIDA = join(RAIZ, 'public', 'arte');

/** [archivo original, carpeta de salida, nombre de salida, anchos] */
const TRABAJOS = [
  ...['boxeador', 'boxeadora', 'cajetilla', 'cientifica', 'estibador', 'maestra', 'realeza', 'tanguero'].map(
    (n) => [`arte/retratos/${n}.png`, 'retratos', n, [160, 320, 640]],
  ),
  ...[3, 4, 5, 6].map((n) => [`arte/reversos/reverso${n}.png`, 'reversos', `reverso${n}`, [120, 240, 480]]),
  // Naipes: qué archivo del zip de Eric es cada carta (identificadas una por una).
  // Para reemplazar una carta, alcanza con poner la corregida con el mismo nombre de archivo.
  ...Object.entries({
    espada: { 1: '04', 2: '03', 3: '13', 4: '09', 5: '01', 6: '14', 7: '08', 10: '15', 11: '07', 12: '06' },
    basto: { 1: '02', 2: '12', 3: '10', 4: '11', 5: '16', 6: '05', 7: '31', 10: '20', 11: '23', 12: '25' },
    copa: { 1: '18', 2: '27', 3: '24', 4: '17', 5: '28', 6: '19', 7: '29', 10: '30', 11: '21', 12: '22' },
    oro: { 1: '26', 2: '32', 3: '39', 4: '36', 5: '33', 6: '40', 7: '38', 10: '35', 11: '34', 12: '37' },
  }).flatMap(([palo, cartas]) =>
    Object.entries(cartas).map(([numero, archivo]) => [
      `arte/naipes/cartas/carta_${archivo}.png`,
      'naipes',
      `${numero}-${palo}`,
      [160, 320, 630],
    ]),
  ),
  ['arte/logos/logo-principal.png', 'logos', 'logo-principal', [480, 960]],
  ['arte/logos/logo-interno.png', 'logos', 'logo-interno', [320, 640]],
];

let total = 0;
for (const [original, carpeta, nombre, anchos] of TRABAJOS) {
  const entrada = join(RAIZ, original);
  if (!existsSync(entrada)) {
    console.warn(`Falta ${original}: se saltea.`);
    continue;
  }
  mkdirSync(join(SALIDA, carpeta), { recursive: true });
  for (const ancho of anchos) {
    const destino = join(SALIDA, carpeta, `${nombre}-${ancho}.webp`);
    await sharp(entrada).resize({ width: ancho }).webp({ quality: 80 }).toFile(destino);
    const kb = Math.round(statSync(destino).size / 1024);
    total += kb;
    console.log(`${carpeta}/${nombre}-${ancho}.webp  ${kb} KB`);
  }
}
console.log(`Total: ${total} KB`);
