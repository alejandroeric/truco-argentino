// Tipos de la IA: niveles, personalidades y memoria del partido.

export type Dificultad = 'dominguero' | 'canchero' | 'taita';
export type IdPersonalidad = 'donCarmelo' | 'laTurca' | 'pibeBrian' | 'doniaRosa';

/** Qué sabe hacer cada nivel (tabla aprobada en la Fase 2). */
export interface Habilidades {
  /** Juega como principiante: reglas simples según lo que tiene, sin calcular. */
  juegaPorReglas: boolean;
  /** Cuenta del envido: usa lo que el rival dijo y tiró para deducir sus cartas. */
  cuentaEnvido: boolean;
  /** Pistas de comportamiento: cómo abre, cómo mata, qué canta. */
  pistas: boolean;
  /** Cómo valora los puntos: sueltos, según el chico o según el partido completo. */
  marcador: 'puntos' | 'chico' | 'partido';
  /** Sabe decir "no quiero" a tiempo (si no, quiere con cartas flojas). */
  noQuieroATiempo: boolean;
  mentira: 'obvia' | 'criterio' | 'sinPatron';
  pesca: 'no' | 'aVeces' | 'siYDetecta';
  /** Apura cuando ve al rival flojo y detecta cuando lo apuran. */
  apurar: boolean;
  perfil: 'no' | 'simple' | 'completo';
  /** Juega contra la imagen que dio en la mesa. */
  imagen: boolean;
  /** Guarda o tira la carta fuerte según convenga. */
  cartaFuerte: 'no' | 'aVeces' | 'si';
  estadoEmocional: boolean;
  /** Probabilidad de cometer un error a propósito en jugadas de cartas y de truco. */
  errores: number;
  /** Qué pasa cuando le muestran que le mintieron. */
  picarse: 'real' | 'realMenos' | 'actuado';
  /** Ruido en las decisiones parejas (0 = siempre la mejor). */
  ruido: number;
}

export interface Personalidad {
  id: IdPersonalidad;
  nombre: string;
  descripcion: string;
  /** Tendencia a cantar y subir (0 a 1). */
  agresividad: number;
  /** Frecuencia base de mentira (0 a 1). */
  mentira: number;
  /** Cuánto se arriesga a querer con cartas dudosas (0 a 1). */
  riesgo: number;
  /** Cuánto se pica cuando le muestran una mentira (0 a 1). */
  picabilidad: number;
  /** Ganas de mostrar las cartas para boquear (0 a 1). */
  boquea: number;
  /** Tendencia a esconder las cartas altas en primera (0 a 1). */
  escondeAltas: number;
  /** Ganas de ir a la pesca (0 a 1). */
  pesca: number;
  /** Se vuelve más agresiva cuando está en malas. */
  agresivaEnMalas: boolean;
  /** Desconfianza extra sobre el mínimo del nivel. */
  desconfianzaExtra: number;
}

/** Lo que la IA recuerda del rival durante el partido (nunca cartas: comportamiento). */
export interface PerfilRival {
  manosObservadas: number;
  manosConTruco: number;
  trucoVerificados: number;
  trucoMentiras: number;
  envidoVerificados: number;
  envidoMentiras: number;
  declaracionesVerificadas: number;
  declaracionesFalsas: number;
  pescas: number;
  /** Cómo responde el rival a los cantos de la IA: cuántas veces no quiso y cuántas respondió. */
  trucoNoQuiso: number;
  trucoRespondio: number;
  envidoNoQuiso: number;
  envidoRespondio: number;
  /** Neto de puntos del rival en las últimas manos (positivo = ganó). */
  resultados: number[];
  /** Manos que le quedan "caliente" al rival. */
  calienteManos: number;
}

/** Lo que el rival vio de la IA. */
export interface ImagenPropia {
  mentirasDescubiertas: number;
  verdadesMostradas: number;
  pescasVistas: number;
}

export interface MemoriaIA {
  perfil: PerfilRival;
  imagen: ImagenPropia;
  /** Manos que le quedan picada a la IA (cambia su juego si el nivel se pica de verdad). */
  picado: number;
  /** Para gestos de la Fase 3: la IA "actúa" que se picó aunque decida en frío. */
  picadoActuado: number;
  /** Número de mano ya aprendida, para no aprender dos veces. */
  ultimaManoAprendida: number;
}

export type EstadoEmocional = 'neutral' | 'desesperado' | 'comodo' | 'caliente' | 'confiado';
