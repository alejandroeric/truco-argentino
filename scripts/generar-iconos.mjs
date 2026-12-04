// Arma los íconos de la app (se corre una vez): el 1 de espada sobre el paño verde.
//   node scripts/generar-iconos.mjs
import sharp from 'sharp';

const PANO = '#1e4a34';
const carta = 'public/arte/naipes/1-espada-630.webp';

async function icono(lado, altoCarta, salida) {
  const naipe = await sharp(carta).resize({ height: Math.round(lado * altoCarta) }).toBuffer();
  await sharp({ create: { width: lado, height: lado, channels: 4, background: PANO } })
    .composite([{ input: naipe, gravity: 'center' }])
    .png()
    .toFile(salida);
  console.log('✓', salida);
}

await icono(192, 0.82, 'public/iconos/icono-192.png');
await icono(512, 0.82, 'public/iconos/icono-512.png');
// "maskable": Android lo recorta en círculo o gota; la carta queda dentro de la zona segura.
await icono(512, 0.62, 'public/iconos/icono-maskable-512.png');
await icono(180, 0.8, 'public/iconos/apple-touch-icon.png');
