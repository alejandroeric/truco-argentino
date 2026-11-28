// Prepara un naipe que viene con fondo magenta (JPG sin transparencia) para usarlo como carta_XX.png.
// Uso: node scripts/preparar-naipe.mjs "arte/naipes/cartas/siete espada.jpg" carta_08
// - Quita el magenta de afuera (relleno desde los bordes) y suaviza el borde para que no quede rosado.
// - Si encuentra magenta ADENTRO de la carta, no la procesa y avisa (el dibujo tiene un agujero).
//   Con --rellenar, ese magenta de adentro se pinta del color crema del papel de las cartas.
// - Recorta la carta, la lleva a 630 x 950 como las demás y, si ya existía carta_XX.png,
//   guarda la anterior en arte/naipes/cartas/anteriores/ (no se borra nada).
// Después hay que correr `npm run imagenes`.
import { existsSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const rellenar = process.argv.includes('--rellenar');
const [origen, nombre] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!origen || !/^carta_\d\d$/.test(nombre ?? '')) {
  console.error('Uso: node scripts/preparar-naipe.mjs "<archivo con fondo magenta>" carta_XX');
  process.exit(1);
}
const DIR = 'arte/naipes/cartas';
const ANCHO = 630;
const ALTO = 950;
const CREMA = [244, 231, 207]; // el papel de las demás cartas

// Cuánto "magenta" tiene un píxel: 1 = magenta puro, 0 = nada.
const magentez = (r, g, b) => Math.max(0, Math.min(1, (Math.min(r, b) - g - 60) / 120));

const { data, info } = await sharp(origen).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
const mag = new Uint8Array(w * h);
for (let i = 0; i < w * h; i++) mag[i] = magentez(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]) > 0.5 ? 1 : 0;

// Relleno desde los bordes: lo magenta conectado con el borde es "afuera".
const afuera = new Uint8Array(w * h);
const pila = [];
for (let x = 0; x < w; x++) pila.push(x, (h - 1) * w + x);
for (let y = 0; y < h; y++) pila.push(y * w, y * w + w - 1);
while (pila.length) {
  const i = pila.pop();
  if (afuera[i] || !mag[i]) continue;
  afuera[i] = 1;
  const x = i % w;
  if (x > 0) pila.push(i - 1);
  if (x < w - 1) pila.push(i + 1);
  if (i >= w) pila.push(i - w);
  if (i < w * (h - 1)) pila.push(i + w);
}

let interior = 0;
let x0 = w, y0 = h, x1 = 0, y1 = 0;
for (let i = 0; i < w * h; i++) {
  if (afuera[i]) continue;
  if (mag[i]) interior++;
  const x = i % w, y = (i - x) / w;
  if (x < x0) x0 = x;
  if (x > x1) x1 = x;
  if (y < y0) y0 = y;
  if (y > y1) y1 = y;
}
if (interior > 500 && !rellenar) {
  console.error(`${origen}: tiene ${interior} píxeles magenta ADENTRO de la carta. No se procesa: hay que corregir el dibujo.`);
  process.exit(2);
}

// Transparencia: afuera = 0; en una franja de 4 px junto al afuera, según cuánto magenta tenga
// (y se le saca el tinte rosado a ese borde).
const rgba = Buffer.alloc(w * h * 4);
const cercaDeAfuera = (i) => {
  const x = i % w, y = (i - x) / w;
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -4; dx <= 4; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && xx < w && yy >= 0 && yy < h && afuera[yy * w + xx]) return true;
    }
  return false;
};
for (let i = 0; i < w * h; i++) {
  let r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
  let a = 255;
  if (afuera[i]) a = 0;
  else if (rellenar && !cercaDeAfuera(i) && magentez(r, g, b) > 0) {
    // Magenta de adentro: se mezcla con el crema del papel según cuánto magenta tenga, con un
    // grano leve para que no quede plano. El borde (antialias) se mezcla a medias.
    const m = Math.min(1, magentez(r, g, b) * 1.6);
    const grano = Math.round((Math.random() - 0.5) * 6);
    const tinte = Math.max(0, Math.min(r, b) - g);
    r = Math.round((r - tinte) * (1 - m) + (CREMA[0] + grano) * m);
    g = Math.round(g * (1 - m) + (CREMA[1] + grano) * m);
    b = Math.round((b - tinte) * (1 - m) + (CREMA[2] + grano) * m);
  } else if (cercaDeAfuera(i)) {
    // El tinte rosado/lila es cuánto superan el rojo y el azul al verde: se lo saca y, si era
    // mucho, el píxel se vuelve transparente en proporción.
    const tinte = Math.max(0, Math.min(r, b) - g);
    a = Math.round(255 * Math.max(0, 1 - magentez(r, g, b) - tinte / 90));
    r -= tinte;
    b -= tinte;
  }
  rgba[i * 4] = r;
  rgba[i * 4 + 1] = g;
  rgba[i * 4 + 2] = b;
  rgba[i * 4 + 3] = a;
}

const destino = join(DIR, `${nombre}.png`);
if (existsSync(destino)) {
  mkdirSync(join(DIR, 'anteriores'), { recursive: true });
  let respaldo = join(DIR, 'anteriores', `${nombre}.png`);
  for (let n = 2; existsSync(respaldo); n++) respaldo = join(DIR, 'anteriores', `${nombre}-${n}.png`);
  renameSync(destino, respaldo);
  console.log(`La anterior quedó en ${respaldo}`);
}
const proporcion = (x1 - x0 + 1) / (y1 - y0 + 1);
await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
  .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
  .resize(ANCHO, ALTO, { fit: 'fill' })
  .png()
  .toFile(destino);
const deformacion = Math.abs(proporcion / (ANCHO / ALTO) - 1) * 100;
console.log(`${destino} listo (proporción original ${proporcion.toFixed(3)}, se estiró ${deformacion.toFixed(1)}%)`);
