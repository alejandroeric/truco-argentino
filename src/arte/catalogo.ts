// Catálogo del arte de Eric: retratos (para el jugador y para los rivales) y reversos de cartas.
// Las imágenes están en public/arte, optimizadas con `npm run imagenes`.

export type IdRetrato =
  | 'boxeador'
  | 'boxeadora'
  | 'cajetilla'
  | 'cientifica'
  | 'estibador'
  | 'maestra'
  | 'realeza'
  | 'tanguero';

export interface Retrato {
  id: IdRetrato;
  /** Apodo con el que aparece en la mesa. */
  apodo: string;
}

export const RETRATOS: readonly Retrato[] = [
  { id: 'tanguero', apodo: 'El Tanguero' },
  { id: 'realeza', apodo: 'La Realeza' },
  { id: 'boxeador', apodo: 'El Boxeador' },
  { id: 'boxeadora', apodo: 'La Boxeadora' },
  { id: 'cajetilla', apodo: 'El Cajetilla' },
  { id: 'maestra', apodo: 'La Maestra' },
  { id: 'estibador', apodo: 'El Estibador' },
  { id: 'cientifica', apodo: 'La Científica' },
];

export const ANCHOS_RETRATO = [160, 320, 640] as const;

export function retrato(id: IdRetrato): Retrato {
  return RETRATOS.find((r) => r.id === id)!;
}

export function urlRetrato(id: IdRetrato, ancho: (typeof ANCHOS_RETRATO)[number]): string {
  return `/arte/retratos/${id}-${ancho}.webp`;
}

/** srcset para que el navegador elija el tamaño justo según la pantalla. */
export function srcsetRetrato(id: IdRetrato): string {
  return ANCHOS_RETRATO.map((a) => `${urlRetrato(id, a)} ${a}w`).join(', ');
}

export const LOGOS = {
  principal: { src: '/arte/logos/logo-principal-480.webp', srcset: '/arte/logos/logo-principal-480.webp 480w, /arte/logos/logo-principal-960.webp 960w' },
  interno: { src: '/arte/logos/logo-interno-320.webp', srcset: '/arte/logos/logo-interno-320.webp 320w, /arte/logos/logo-interno-640.webp 640w' },
} as const;

/** Naipes de Eric (arte/naipes): uno por carta, en tres tamaños. */
export const ANCHOS_NAIPE = [160, 320, 630] as const;

export function urlNaipe(carta: { numero: number; palo: string }, ancho: (typeof ANCHOS_NAIPE)[number]): string {
  return `/arte/naipes/${carta.numero}-${carta.palo}-${ancho}.webp`;
}

export function srcsetNaipe(carta: { numero: number; palo: string }): string {
  return ANCHOS_NAIPE.map((a) => `${urlNaipe(carta, a)} ${a}w`).join(', ');
}

/** Reversos de las cartas, dibujados por Eric (arte/reversos). */
export type IdReverso = 'reverso3' | 'reverso4' | 'reverso5' | 'reverso6';

export interface Reverso {
  id: IdReverso;
  nombre: string;
}

export const REVERSOS: readonly Reverso[] = [
  { id: 'reverso4', nombre: 'Bandoneón y rosas' },
  { id: 'reverso3', nombre: 'Mate y espadas' },
  { id: 'reverso5', nombre: 'El Obelisco' },
  { id: 'reverso6', nombre: 'Truco Argentino' },
];

export const ANCHOS_REVERSO = [120, 240, 480] as const;

export function srcsetReverso(id: IdReverso): string {
  return ANCHOS_REVERSO.map((a) => `/arte/reversos/${id}-${a}.webp ${a}w`).join(', ');
}
