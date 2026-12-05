// Arma los íconos de la app (se corre una vez): el medallón "TA" de Eric con cartas españolas (arte/botones/nuevologo.jpeg).
//   node scripts/generar-iconos.mjs
import sharp from 'sharp';

const FONDO = '#10291c';
const ORIGEN = 'arte/botones/nuevologo.jpeg';

/** El medallón recortado en círculo (sin el blanco de las esquinas), de `lado` píxeles. */
async function medallon(lado) {
  const recortado = await sharp(ORIGEN).trim({ background: '#ffffff', threshold: 30 }).toBuffer();
  const { width, height } = await sharp(recortado).metadata();
  const d = Math.min(width, height);
  const cuadrado = await sharp(recortado).extract({ left: Math.floor((width - d) / 2), top: Math.floor((height - d) / 2), width: d, height: d }).resize(lado, lado).toBuffer();
  const mascara = Buffer.from(`<svg width="${lado}" height="${lado}"><circle cx="${lado / 2}" cy="${lado / 2}" r="${lado / 2 - 1}" fill="#fff"/></svg>`);
  return sharp(cuadrado).ensureAlpha().composite([{ input: mascara, blend: 'dest-in' }]).png().toBuffer();
}

/** Ícono cuadrado: el medallón ocupa `parte` del lado; fondo transparente o del color de la app. */
async function icono(lado, parte, fondo, salida) {
  const m = await medallon(Math.round(lado * parte));
  await sharp({ create: { width: lado, height: lado, channels: 4, background: fondo ?? { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: m, gravity: 'center' }])
    .png()
    .toFile(salida);
  console.log('✓', salida);
}

await icono(192, 1, null, 'public/iconos/icono-192.png');
await icono(512, 1, null, 'public/iconos/icono-512.png');
// "maskable": Android lo recorta en círculo o gota; el medallón queda dentro de la zona segura.
await icono(512, 0.8, FONDO, 'public/iconos/icono-maskable-512.png');
// iPhone no acepta transparencia (la pinta de negro): fondo del color de la app.
await icono(180, 0.92, FONDO, 'public/iconos/apple-touch-icon.png');
await icono(48, 1, null, 'public/iconos/favicon-48.png');
