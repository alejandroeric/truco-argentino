// Guion de voces aprobado por Eric (GUION.md). Fuente única: de acá salen los textos de los globos
// en la mesa y lo que genera scripts/generar-voces.ts, así lo que se lee y lo que se oye no se
// desincronizan. Solo sintaxis "borrable" de TypeScript: Node la corre directo, sin compilar.
import type { IdRetrato } from '../arte/catalogo';

/** Cantos que dicen los ocho personajes, cada uno con su voz. */
export const CANTOS = {
  envido: 'Envido',
  realEnvido: 'Real envido',
  faltaEnvido: 'Falta envido',
  truco: 'Truco',
  retruco: 'Quiero retruco',
  valeCuatro: 'Quiero vale cuatro',
  quiero: 'Quiero',
  noQuiero: 'No quiero',
  flor: 'Flor',
  contraflor: 'Contraflor',
  contraflorAlResto: 'Contraflor al resto',
  conFlorQuiero: 'Con flor quiero',
  conFlorMeAchico: 'Con flor me achico',
  sonBuenas: 'Son buenas',
  mazo: 'Me voy al mazo',
  envidoYTruco: 'Envido y truco',
  realEnvidoYTruco: 'Real envido y truco',
  faltaEnvidoYTruco: 'Falta envido y truco',
  /** Después de decir un número que le gana al que declaró el otro. */
  porAtrevido: 'Por atrevido',
} as const;
export type IdCanto = keyof typeof CANTOS;

/** Los puntos del envido que se pueden declarar, dichos en letras. */
export const NUMEROS: Readonly<Record<number, string>> = {
  0: 'Cero', 1: 'Uno', 2: 'Dos', 3: 'Tres', 4: 'Cuatro', 5: 'Cinco', 6: 'Seis', 7: 'Siete',
  20: 'Veinte', 21: 'Veintiuno', 22: 'Veintidós', 23: 'Veintitrés', 24: 'Veinticuatro',
  25: 'Veinticinco', 26: 'Veintiséis', 27: 'Veintisiete', 28: 'Veintiocho', 29: 'Veintinueve',
  30: 'Treinta', 31: 'Treinta y uno', 32: 'Treinta y dos', 33: 'Treinta y tres',
};

export const MOMENTOS = [
  'sentarse',
  'ganaMano',
  'pierdeMano',
  'noLeQuieren',
  'leQuieren',
  'porGanar',
  'porPerder',
  'ganaPartido',
  'pierdePartido',
] as const;
export type Momento = (typeof MOMENTOS)[number];

export interface Personaje {
  /** Cómo debería sonar, para elegir la voz en ElevenLabs. */
  voz: string;
  frases: Record<Momento, readonly string[]>;
}

export const PERSONAJES: Record<IdRetrato, Personaje> = {
  tanguero: {
    voz: 'Hombre de 55 a 65 años, grave, pausado, porteño de barrio, con ronquera de cafetín.',
    frases: {
      sentarse: ['Buenas noches. Sentate, que la noche es larga.', 'Barajá tranquilo. Acá nadie tiene apuro.'],
      ganaMano: ['Despacito y con cadencia, como en la milonga.', 'Esta va para el anotador.'],
      pierdeMano: ['Bien jugada. Pero la noche recién empieza.', 'Se me fue el paso, nada más.'],
      noLeQuieren: ['¿Ya te achicaste? Qué lástima.', 'Hacés bien. No había lugar para los dos.'],
      leQuieren: ['Así me gusta. Con ganas.'],
      porGanar: ['Ya se oye el bandoneón del final.'],
      porPerder: ['Todavía me queda un tango en el bolsillo.'],
      ganaPartido: ['Gracias por el baile.', 'Otra noche que se lleva el viejo.'],
      pierdePartido: ['Me ganaste bien. Te debo un café.', 'Hoy la suerte bailó con vos.'],
    },
  },
  realeza: {
    voz: 'Mujer de 35 a 45 años, elegante, altanera y teatral, porteña de los años veinte.',
    frases: {
      sentarse: ['Encantada, corazón. Tratá de estar a la altura.', 'Repartí con cuidado, que me hice las uñas.'],
      ganaMano: ['Naturalmente.', '¿Hacía falta discutirlo?'],
      pierdeMano: ['Te la presto. Por esta vez.', 'Qué atrevimiento.'],
      noLeQuieren: ['Sabia decisión, corazón.', 'Nadie se anima con una reina.'],
      leQuieren: ['Valiente. O inconsciente.'],
      porGanar: ['Andá preparando la reverencia.'],
      porPerder: ['Una dama nunca pierde la compostura.'],
      ganaPartido: ['Fue un placer. Para mí, sobre todo.', 'Podés besar el anillo.'],
      pierdePartido: ['Me distraje con el brillo de mis perlas.', 'Disfrutalo, corazón. No se repite.'],
    },
  },
  boxeador: {
    voz: 'Hombre de 30 a 40 años, grave y áspera, de pocas palabras.',
    frases: {
      sentarse: ['Vamos. Primer round.', 'Guardia alta.'],
      ganaMano: ['¡Al mentón!', 'Uno, dos. Ahí está.'],
      pierdeMano: ['Eso no me dolió.', 'Me agarraste mal parado.'],
      noLeQuieren: ['¿Tirás la toalla tan rápido?', 'Ni subiste al ring.'],
      leQuieren: ['Eso. Cara a cara.'],
      porGanar: ['Último round.'],
      porPerder: ['Contá hasta diez, que me levanto.'],
      ganaPartido: ['Nocaut.', 'Levantame la mano, referí.'],
      pierdePartido: ['Buena pelea. Quiero revancha.', 'Ganaste por puntos. Nada más.'],
    },
  },
  boxeadora: {
    voz: 'Mujer de 30 a 40 años, firme, algo ronca, decidida, de barrio.',
    frases: {
      sentarse: ['Sentate. Y no me tengas lástima.', 'Acá se pelea limpio, ¿eh?'],
      ganaMano: ['¡Tomá, directo a la mandíbula!', '¿Viste? Pego primero.'],
      pierdeMano: ['Me rozaste, nada más.', 'Bien. Ahora sí me calentaste.'],
      noLeQuieren: ['¿Te asustaste? Si ni te toqué.', 'Corré, corré nomás.'],
      leQuieren: ['Así me gusta. Guantes arriba.'],
      porGanar: ['Te quedan dos piñas, contadas.'],
      porPerder: ['Las mejores peleas se dan contra las cuerdas.'],
      ganaPartido: ['Andá a ponerte hielo.', 'La campeona sigue invicta.'],
      pierdePartido: ['Hoy me ganaste. Mañana vemos.', 'Bien boxeado. Lo reconozco.'],
    },
  },
  cajetilla: {
    voz: 'Hombre de 30 a 40 años, nasal, pituco de Barrio Norte, aburrido y superior.',
    frases: {
      sentarse: ['Qué ambiente tan... pintoresco.', 'Juguemos, aunque sea por caridad.'],
      ganaMano: ['Elemental.', 'Ni se me arrugó la galera.'],
      pierdeMano: ['Debe ser el humo de este lugar.', 'Mirá vos. Suerte de principiante.'],
      noLeQuieren: ['Prudente. Muy de tu clase.', 'Ah, ¿no? Qué decepción.'],
      leQuieren: ['Vaya, vaya. Tenemos coraje.'],
      porGanar: ['Que vayan trayendo el coche.'],
      porPerder: ['Esto en el Jockey Club no pasa.'],
      ganaPartido: ['Fue entretenido. Un poco.', 'Anotalo a mi cuenta. Ah, no, gané yo.'],
      pierdePartido: ['Tomá, para un café. Te lo ganaste.', 'La alcurnia también sabe perder. Poco, pero sabe.'],
    },
  },
  maestra: {
    voz: 'Mujer de 55 a 65 años, clara, firme, didáctica; severa pero con cariño.',
    frases: {
      sentarse: ['Buenas noches. Espalda derecha, por favor.', 'A ver qué aprendimos hoy.'],
      ganaMano: ['Correcto. Diez, y felicitaciones.', 'Eso se llama hacer los deberes.'],
      pierdeMano: ['Bien. Te pongo un muy bueno.', 'Me equivoqué. Pasa en las mejores familias.'],
      noLeQuieren: ['¿No estudiaste? Se nota.', 'Eso merece una nota en el cuaderno.'],
      leQuieren: ['Valentía. Pasá al frente.'],
      porGanar: ['Vayan guardando los útiles.'],
      porPerder: ['Todavía no tocó el timbre.'],
      ganaPartido: ['La clase terminó. Repasen en casa.', 'Yo aprobé. Vos, a marzo.'],
      pierdePartido: ['Bien jugado. Te ganaste la estrellita.', 'Por hoy, la clase la diste vos.'],
    },
  },
  estibador: {
    voz: 'Hombre de 45 a 55 años, grave y ronca, de puerto (La Boca), directo y campechano.',
    frases: {
      sentarse: ['Buenas. Recién salgo del turno.', 'Dale, que el barco no espera.'],
      ganaMano: ['¡Y a la bodega!', 'Esta la cargo yo.'],
      pierdeMano: ['Se me resbaló la soga.', 'Bien ahí. Bien ahí.'],
      noLeQuieren: ['¿Ni la levantás? Si es liviana.', 'Así no se descarga un barco, eh.'],
      leQuieren: ['¡Eso! Hombro con hombro.'],
      porGanar: ['Ya se ve el muelle.'],
      porPerder: ['El que labura no se rinde.'],
      ganaPartido: ['Carga completa. ¡Zarpamos!', 'Otro día laburado.'],
      pierdePartido: ['Me ganaste limpio. Te invito una ginebra.', 'Hoy me tocó la carga pesada.'],
    },
  },
  cientifica: {
    voz: 'Mujer de 35 a 45 años, precisa, habla rápido, con una risa contenida algo maliciosa.',
    frases: {
      sentarse: ['Excelente. Un nuevo sujeto de estudio.', 'Variables controladas. Empecemos.'],
      ganaMano: ['Tal como lo calculé.', 'Hipótesis confirmada.'],
      pierdeMano: ['Interesante. Muy interesante.', 'Un error de medición. Repitamos.'],
      noLeQuieren: ['Era estadísticamente previsible.', 'Dato anotado: se asusta fácil.'],
      leQuieren: ['Fascinante. Sigamos el experimento.'],
      porGanar: ['Los números no mienten. Ya casi está.'],
      porPerder: ['Todavía falta la prueba definitiva.'],
      ganaPartido: ['Experimento exitoso. Gracias por participar.', 'Voy a publicar estos resultados.'],
      pierdePartido: ['Resultado inesperado. Lo voy a estudiar.', 'Mis cálculos fallaron. Por ahora.'],
    },
  },
};

/** Nombre del archivo de cada grabación, dentro de src/sonido/archivos/voces/<retrato>/. */
export const archivoCanto = (c: IdCanto): string => `canto-${c}`;
export const archivoNumero = (n: number): string => `numero-${n}`;
export const archivoFrase = (m: Momento, i: number): string => `frase-${m}-${i + 1}`;

/** Todo lo que hay que grabar para un personaje: archivo y texto. */
export function grabacionesDe(id: IdRetrato): { archivo: string; texto: string }[] {
  const lista: { archivo: string; texto: string }[] = [];
  for (const [c, texto] of Object.entries(CANTOS)) lista.push({ archivo: archivoCanto(c as IdCanto), texto });
  for (const [n, texto] of Object.entries(NUMEROS)) lista.push({ archivo: archivoNumero(Number(n)), texto });
  const p = PERSONAJES[id];
  for (const m of MOMENTOS) p.frases[m].forEach((texto, i) => lista.push({ archivo: archivoFrase(m, i), texto }));
  return [...lista, ...grabacionesDeVersos()];
}

// --- Versos de Eric (aprobados el 2026-11-28) ---
// El verso termina en el canto, así que decir el verso ES cantar. La IA los elige sin mirar sus
// cartas (si no, "con estas tres porquerías" delataría la mano). Los que le hablan a un hombre
// ("hermano", "compañero") tienen versión en femenino; si no hay una que rime, no se usan con mujeres.

export type CantoConVerso =
  | 'envido'
  | 'realEnvido'
  | 'faltaEnvido'
  | 'faltaEnvidoYTruco'
  | 'truco'
  | 'retruco'
  | 'valeCuatro'
  | 'flor'
  | 'contraflorAlResto'
  | 'mazo';

export interface Verso {
  id: string;
  /**
   * El canto que hace el verso, o un remate al jugar una carta: 'ganaRonda' (la carta gana la
   * ronda, "¡Tomá, para que te entretengas!") o 'tiraBrava' (abre la ronda con un ancho o un
   * siete bravo: "Tomá, matá esa si podés").
   */
  canto: CantoConVerso | 'ganaRonda' | 'tiraBrava';
  texto: string;
  /** Si le habla a un hombre: la versión para una mujer, o null si no tiene (y entonces no se usa). */
  paraElla?: string | null;
  /** Solo tiene sentido en ciertas jugadas. */
  condicion?: 'respondeTruco' | 'respondeEnvido' | 'rivalJugoUnAs' | 'anchoDeEspada';
}

export const VERSOS: readonly Verso[] = [
  { id: 'sapo', canto: 'envido', texto: 'Una carrera corrieron el sapo y la comadreja, y el sapo, al aventajarla, le dijo envido en la oreja.' },
  { id: 'flaco', canto: 'envido', texto: 'Vengo flaco de bolsillo pero gordo de coraje; te tiro un envido seco para ver si te da el traje.' },
  { id: 'presumido', canto: 'realEnvido', texto: 'Aunque suene presumido, yo te canto el real envido.' },
  {
    id: 'agrandes',
    canto: 'faltaEnvido',
    texto: 'No te agrandes, compañero, que recién empieza el baile; con estas tres porquerías te canto falta envido al aire.',
    paraElla: 'No te agrandes, compañera, que recién empieza el baile; con estas tres porquerías te canto falta envido al aire.',
  },
  { id: 'prepo', canto: 'truco', texto: 'No te asustes por la cara ni por cómo tiro el naipe; te canto truco de prepo y que Dios te acompañe.' },
  { id: 'lindas', canto: 'truco', texto: 'Tengo tres cartas tan lindas que parecen un dibujo; agarrate de la silla porque acá te canto truco.' },
  {
    id: 'primero',
    canto: 'retruco',
    condicion: 'respondeTruco',
    texto: 'Vos me cantaste primero, te hiciste el guapo y el rudo; ¡quiero retruco, hermano, y te dejo bien mudo!',
    paraElla: 'Vos me cantaste primero, te hiciste la guapa y la ruda; ¡quiero retruco, hermana, y te dejo bien muda!',
  },
  { id: 'chiquitas', canto: 'retruco', texto: 'No me vengas con chiquitas que yo juego a lo pesado; quiero retruco en la mesa y el partido liquidado.' },
  {
    id: 'as',
    canto: 'valeCuatro',
    condicion: 'rivalJugoUnAs',
    texto: 'Si pensás que me achico porque tiraste el as, ¡quiero vale cuatro, viejo, y no hablemos más!',
    paraElla: 'Si pensás que me achico porque tiraste el as, ¡quiero vale cuatro, vieja, y no hablemos más!',
  },
  { id: 'piojo', canto: 'flor', texto: 'Por el río Paraná venía navegando un piojo, con un hachazo en el ojo y una flor en el ojal.' },
  { id: 'laburo', canto: 'flor', texto: 'Aquí me pongo a cantar porque no encuentro laburo; tengo tres tantos de flor y dos de truco seguro.' },
  { id: 'toma', canto: 'ganaRonda', texto: '¡Tomá, para que te entretengas!' },

  // --- Segunda tanda de Eric (pendiente de depurar: quedarse con las mejores) ---
  {
    id: 'misterio',
    canto: 'flor',
    texto: 'Tengo en la mano un misterio, tengo en el alma un dolor; no se me ponga tan serio, que en la mano tengo flor.',
    paraElla: 'Tengo en la mano un misterio, tengo en el alma un dolor; no se me ponga tan seria, que en la mano tengo flor.',
  },
  { id: 'remanso', canto: 'flor', texto: 'En la estancia del remanso, a una vaca medio loca la seguía un toro manso con una flor en la boca.' },
  { id: 'maceta', canto: 'flor', texto: 'Ayer pasé por tu casa y me tiraste con una flor; hoy cuando pase de nuevo: ¡sin maceta, por favor!' },
  {
    id: 'pino',
    canto: 'envido',
    condicion: 'respondeEnvido',
    texto: 'En la puerta de mi casa tengo una planta de pino; si no tenés treinta y tres, no me cantes el envido.',
  },
  {
    id: 'tero',
    canto: 'envido',
    condicion: 'respondeTruco',
    texto: 'Por el río Paraná venía navegando un tero, y en el pico traía un cartel que decía: ¡envido primero!',
  },
  {
    id: 'pejerrey',
    canto: 'faltaEnvido',
    texto: 'En el medio de la mar suspiraba un pejerrey, y en el suspiro decía: ¡falta envido, che, mi rey!',
    paraElla: 'En el medio de la mar suspiraba un pejerrey, y en el suspiro decía: ¡falta envido, che, mi reina!',
  },
  {
    id: 'sombras',
    canto: 'truco',
    texto: "A mí no me asustan sombras ni bultos que se menean; te canto el truco, paisano, pa' que veas cómo pelean.",
    paraElla: "A mí no me asustan sombras ni bultos que se menean; te canto el truco, paisana, pa' que veas cómo pelean.",
  },
  {
    id: 'relampagos',
    canto: 'truco',
    texto: "No me asustan los relámpagos ni el ruido de los carruajes; te canto el truco, paisano, pa' medirte el coraje.",
    paraElla: "No me asustan los relámpagos ni el ruido de los carruajes; te canto el truco, paisana, pa' medirte el coraje.",
  },
  {
    id: 'perro',
    canto: 'truco',
    texto: 'En el fondo de mi rancho tengo un perro muy astuto, que apenas ve buenas cartas empieza a ladrar: ¡truco!',
  },
  {
    id: 'benteveo',
    canto: 'truco',
    texto: 'De allá vengo, de la sierra, donde canta el benteveo; te canto el truco, amigo, aunque me veas medio feo.',
    paraElla: 'De allá vengo, de la sierra, donde canta el benteveo; te canto el truco, amiga, aunque me veas medio feo.',
  },
  { id: 'mata', canto: 'tiraBrava', texto: 'Tomá, matá esa si podés.' },
  { id: 'suenos', canto: 'tiraBrava', texto: 'Con este no me ganás ni en sueños.' },
  { id: 'patron', canto: 'tiraBrava', condicion: 'anchoDeEspada', texto: 'Ahí tenés el patrón de la mesa.' },
  // --- Tercera tanda de Eric (2026-12-04): vale cuatro, real envido, retruco, contraflor y flor ---
  {
    id: 'quebracho',
    canto: 'valeCuatro',
    condicion: 'respondeTruco',
    texto: 'Pucha que es lindo el campo cuando florece el quebracho; ¡ahí te va por si sos guapo: quiero vale cuatro!',
    paraElla: 'Pucha que es lindo el campo cuando florece el quebracho; ¡ahí te va por si sos guapa: quiero vale cuatro!',
  },
  { id: 'atao', canto: 'valeCuatro', texto: 'Con el facón en la cintura y el caballo bien atao, yo no me achico ante nadie: ¡vale cuatro, cuñao!', paraElla: null },
  {
    id: 'gardel',
    canto: 'valeCuatro',
    texto: 'Te hacés el guapo con tres cartas de descarte... andá a cantarle a Gardel: ¡vale cuatro!',
    paraElla: 'Te hacés la guapa con tres cartas de descarte... andá a cantarle a Gardel: ¡vale cuatro!',
  },
  {
    id: 'matrero',
    canto: 'valeCuatro',
    condicion: 'respondeTruco',
    texto: 'No me asusta ni el pampero ni el bramido del toro matrero; ¡te juego hasta el recado: quiero vale cuatro, compañero!',
    paraElla: null,
  },
  {
    id: 'olvido',
    canto: 'realEnvido',
    texto: 'De allá arriba vengo bajando, por la huella del olvido; ¡ya que venís tan agrandado, te canto real envido!',
    paraElla: 'De allá arriba vengo bajando, por la huella del olvido; ¡ya que venís tan agrandada, te canto real envido!',
  },
  { id: 'pulperia', canto: 'realEnvido', texto: 'En la pulpería del pago nunca me he quedado dormido; ¡ponga los tantos en la mesa que le tiro real envido!' },
  { id: 'cinto', canto: 'realEnvido', texto: 'Con el mate bien cebado y el facón en el cinto, ¡vaya echando las cuentas que le canto real envido!' },
  {
    id: 'vaina',
    canto: 'retruco',
    condicion: 'respondeTruco',
    texto: 'No me corre con la vaina quien no sabe usar facón; ¡ponga el pecho en la partida: quiero retruco, patrón!',
    paraElla: null,
  },
  {
    id: 'tranquera',
    canto: 'retruco',
    condicion: 'respondeTruco',
    texto: 'Ya que viene tan ligero galopando por el llano, ¡frénese en esta tranquera: quiero retruco, paisano!',
    paraElla: null,
  },
  {
    id: 'diablo',
    canto: 'retruco',
    condicion: 'respondeTruco',
    texto: 'Aunque me vea callado cebando un mate en la sombra, le tiro un quiero retruco ¡que hasta el diablo se le asombra!',
  },
  {
    id: 'florete',
    canto: 'retruco',
    condicion: 'respondeTruco',
    texto: "Mucho humo en la mesa, mucho verso y firulete; ¡te canto quiero retruco pa' que guardes el florete!",
  },
  {
    id: 'jardin',
    canto: 'contraflorAlResto',
    texto: 'Si tiene flor en la mano, yo tengo el jardín entero; ¡vaya ensillando el caballo: contraflor al juego, aparcero!',
    paraElla: null,
  },
  {
    id: 'ramito',
    canto: 'contraflorAlResto',
    texto: "Mucho perfume en la mesa, mucho humo y firulete; ¡te tiro contraflor al resto pa' que guardes el ramito en el ojete!",
  },
  { id: 'yuyos', canto: 'contraflorAlResto', texto: 'No me asusta su jardincito ni el aroma de su yerba; ¡acá le corto los yuyos: contraflor al juego, mi prenda!' },
  {
    id: 'tesoro',
    canto: 'contraflorAlResto',
    texto: 'Usted me muestra una flor como si fuera un tesoro; ¡yo le tiro el campo entero: contraflor al resto, mi toro!',
    paraElla: null,
  },
  { id: 'picaflor', canto: 'flor', texto: 'En el patio de mi rancho nunca falta un picaflor, y en el medio de esta mano me nació tremenda flor.' },
  { id: 'poncho', canto: 'flor', texto: 'Vengo bajando del cerro con el poncho de color; ¡vaya anotando los tantos que en la mano tengo flor!' },
  { id: 'cardo', canto: 'flor', texto: 'Cuando el viento pampero sopla con fuerza y rigor, hasta en el cardo más seco suele nacer una flor.' },
  {
    id: 'pastor',
    canto: 'flor',
    texto: '¡Aro, aro, aro! Por la huella del camino venía un viejo pastor; ¡no se haga ilusiones, cuñado, que me cayó tremenda flor!',
    paraElla: '¡Aro, aro, aro! Por la huella del camino venía un viejo pastor; ¡no se haga ilusiones, cuñada, que me cayó tremenda flor!',
  },
  { id: 'tucuman', canto: 'flor', texto: '¡Aro, aro, aro! De Tucumán vengo bajando con guitarra y buen humor; ¡ponga tres en la libreta porque me ligó una flor!' },
  {
    id: 'zorzal',
    canto: 'flor',
    texto: "¡Aro, aro, aro! En la punta de aquel cerro cantaba un lindo zorzal; ¡acá tengo flor en la mano pa' dejarlo sin hablar!",
    paraElla: "¡Aro, aro, aro! En la punta de aquel cerro cantaba un lindo zorzal; ¡acá tengo flor en la mano pa' dejarla sin hablar!",
  },
  { id: 'alcanfor', canto: 'flor', texto: '¡Aro, aro, aro! En el fondo de mi patio tengo un árbol de alcanfor; ¡guarde el enviudo en el poncho que acá le canto mi flor!' },
];

export const archivoVerso = (id: string, paraElla: boolean): string => `verso-${id}${paraElla ? '-ella' : ''}`;

export interface ContextoVerso {
  /** Quien escucha el verso es un personaje femenino ("La ..."). */
  oyenteEsMujer: boolean;
  /** El canto responde a un truco que cantó el otro. */
  respondeTruco: boolean;
  /** El otro ya jugó un 1 en esta mano. */
  rivalJugoUnAs: boolean;
  /** El canto responde a un envido que cantó el otro (por ejemplo, envido sobre envido). */
  respondeEnvido?: boolean;
  /** La carta que se juega es el ancho de espada. */
  anchoDeEspada?: boolean;
}

/** Los versos que se pueden decir para un canto en esta situación, con el texto que corresponde. */
export function versosPara(canto: Verso['canto'], ctx: ContextoVerso): { id: string; texto: string; archivo: string }[] {
  const lista: { id: string; texto: string; archivo: string }[] = [];
  for (const v of VERSOS) {
    if (v.canto !== canto) continue;
    if (v.condicion === 'respondeTruco' && !ctx.respondeTruco) continue;
    if (v.condicion === 'rivalJugoUnAs' && !ctx.rivalJugoUnAs) continue;
    if (v.condicion === 'respondeEnvido' && !ctx.respondeEnvido) continue;
    if (v.condicion === 'anchoDeEspada' && !ctx.anchoDeEspada) continue;
    const femenina = ctx.oyenteEsMujer && v.paraElla !== undefined;
    if (femenina && v.paraElla === null) continue;
    lista.push({ id: v.id, texto: femenina ? v.paraElla! : v.texto, archivo: archivoVerso(v.id, femenina) });
  }
  return lista;
}

/** Las grabaciones de versos de un personaje (las dos versiones cuando hay femenina). */
export function grabacionesDeVersos(): { archivo: string; texto: string }[] {
  const lista: { archivo: string; texto: string }[] = [];
  for (const v of VERSOS) {
    lista.push({ archivo: archivoVerso(v.id, false), texto: v.texto });
    if (v.paraElla) lista.push({ archivo: archivoVerso(v.id, true), texto: v.paraElla });
  }
  return lista;
}
