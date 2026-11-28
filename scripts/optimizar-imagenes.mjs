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
