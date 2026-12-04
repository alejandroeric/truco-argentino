import { srcsetReverso, type IdReverso } from '../arte/catalogo';

/** Reverso de una carta. `ancho` es el tamaño en pantalla, para elegir la imagen justa. */
export function Reverso({ id, ancho = 72 }: { id: IdReverso; ancho?: number }) {
  return (
    <img
      className="reverso"
      src={`${import.meta.env.BASE_URL}arte/reversos/${id}-240.webp`}
      srcSet={srcsetReverso(id)}
      sizes={`${ancho}px`}
      width={ancho}
      alt=""
      aria-hidden="true"
      decoding="async"
    />
  );
}
