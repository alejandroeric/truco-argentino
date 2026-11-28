import { srcsetNaipe, urlNaipe } from '../arte/catalogo';
import { nombreCarta, type Carta } from '../motor';

/** Un naipe de Eric. `ancho` es el tamaño en pantalla (CSS px) para elegir la imagen justa. */
export function Naipe({ carta, ancho, decorativo = false }: { carta: Carta; ancho: number; decorativo?: boolean }) {
  return (
    <img
      className="naipe"
      src={urlNaipe(carta, 320)}
      srcSet={srcsetNaipe(carta)}
      sizes={`${ancho}px`}
      width={ancho}
      alt={decorativo ? '' : nombreCarta(carta)}
      draggable={false}
      decoding="async"
    />
  );
}
