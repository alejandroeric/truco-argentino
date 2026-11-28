// Solo en desarrollo (npm run dev, ?demo=revelacion): una falta envido preparada para revisar la
// revelación sin depender de la suerte. No se incluye en la app publicada.
import { useState } from 'react';
import { aplicarAccion, c, crearPartidoConCartas, vistaDelJugador, type Accion, type Jugador, type Partido } from '../motor';
import { Revelacion } from './Revelacion';

function preparar(): Partido {
  let p = crearPartidoConCartas({
    cartas: [
      [c(7, 'copa'), c(6, 'copa'), c(1, 'espada')],
      [c(5, 'oro'), c(4, 'oro'), c(12, 'basto')],
    ],
    repartidor: 1,
  });
  const pasos: [Jugador, Accion][] = [
    [0, { tipo: 'cantarEnvido', canto: 'faltaEnvido' }],
    [1, { tipo: 'quiero' }],
    [0, { tipo: 'declararEnvido', puntos: 33 }],
    [1, { tipo: 'sonBuenas' }],
    [0, { tipo: 'irseAlMazo' }],
  ];
  for (const [j, a] of pasos) {
    const r = aplicarAccion(p, j, a);
    if (r.ok) p = r.partido;
  }
  return p;
}

export function DemoRevelacion() {
  const [vuelta, setVuelta] = useState(0);
  const v = vistaDelJugador(preparar(), 0);
  return (
    <main className="mesa">
      <Revelacion key={vuelta} v={v} apodo="La Maestra" reverso="reverso4" onListo={() => setVuelta((n) => n + 1)} />
    </main>
  );
}
