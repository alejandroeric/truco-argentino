import { retrato, srcsetRetrato, urlRetrato, type IdRetrato } from '../arte/catalogo';

/** Retrato de un personaje. `ancho` es el tamaño en pantalla (CSS px), para elegir la imagen justa. */
export function Retrato({
  id,
  ancho,
  redondo = false,
  decorativo = false,
}: {
  id: IdRetrato;
  ancho: number;
  redondo?: boolean;
  decorativo?: boolean;
}) {
  return (
    <img
      className={`retrato ${redondo ? 'redondo' : ''}`}
      src={urlRetrato(id, 320)}
      srcSet={srcsetRetrato(id)}
      sizes={`${ancho}px`}
      width={ancho}
      alt={decorativo ? '' : retrato(id).apodo}
      loading="lazy"
      decoding="async"
    />
  );
}
