# Prompt: Truco Argentino 1 vs 1 (web / PWA)

## Cómo trabajar (leer primero)

- Si algo de este prompt choca con el `CLAUDE.md` global o el del proyecto, **gana el CLAUDE.md**.
  Si no está claro cuál aplica, preguntame.
- Trabajá por fases. Cada fase termina en algo que funciona, con tests que pasan, y **esperás mi OK
  antes de empezar la siguiente**.
- Antes de cada fase: plan corto, decisiones como preguntas con opciones cerradas (una recomendada).
- No instales paquetes sin avisar y justificar. No commitees ni pushees sin que te lo pida.
- Al cerrar cada fase decime qué probaste, qué quedó sin probar y qué tengo que mirar yo.

## El producto

Juego de Truco Argentino **mano a mano (1 vs 1)**, instalable como app (PWA) en celular y PC.
Se juega contra la máquina (sin internet) o contra un amigo online con código de sala.
Tiene que sentirse como jugar en un café porteño de madrugada: cálido, pícaro, artesanal.
Público: argentinos que ya saben jugar. Dispositivo principal: **celular** (pantalla de 375 px).

## Reglas: la fuente es el reglamento ASART

El reglamento está en `Reglamento-Oficial-Asart_final.pdf` (en esta carpeta). Es un PDF de imágenes:
no tiene texto extraíble, hay que leerlo página por página como imagen.
**No busques otro reglamento en la web ni completes con lo que "sabés" del truco.** Donde el PDF no
dice nada, la regla la decido yo (ver "Decisiones a confirmar").

Puntos clave del PDF (número de artículo entre paréntesis), para verificar en la Fase 0:
- Baraja de 40 cartas, sin 8, 9 ni comodines. Jerarquía de truco (5.1): 1 espada, 1 basto,
  7 espada, 7 oro, 3, 2, 1 oro/1 copa, 12, 11, 10, 7 copa/7 basto, 6, 5, 4.
- Envido (4.1): figuras valen 0; dos cartas del mismo palo = 20 + valores; máximo 33.
  Con tres del mismo palo jugando sin flor, se cantan las dos mayores (4.4.3).
- Se canta envido hasta que el último jugador apoya su primera carta (4.1.5-4.1.7).
  "El envido está primero": ante un truco, antes de jugar la primera carta, se puede cantar envido;
  si el truco ya fue querido, no (4.6.11). Se puede cantar real envido sin envido previo (4.6.12).
- Tabla de puntos del envido querido / no querido (4.3) y del truco (5.6).
- Falta envido (4.3.2): si los dos están en malas, gana el chico. Si alguno está en buenas, vale lo
  que le falta al que va ganando para llegar a 30.
- Truco: orden truco → retruco → vale cuatro, sin saltear; solo el que quiso puede subir (5.5, 5.6.1).
- Pardas (5.4): parda en primera, define la segunda; si sigue, la tercera; tres pardas, gana el mano.
- Sin truco cantado, la mano vale 1 punto (5.4.5).
- El ganador del envido debe mostrar sus puntos; si no los muestra o cantó mal, pierde además los
  puntos del truco (4.6.5, 4.6.6, 4.6.9).
- Irse al mazo (8.4): si el envido no se jugó todavía, el rival suma 2 (1 de envido y 1 de truco);
  si ya se jugó, suma lo del truco no querido.
- Carta soltada = carta jugada, no se cambia (5.7).
- Cortesía (5.9): no se canta truco a un 4 en la ronda definitoria.
- Quién reparte primero: cada uno saca una carta al azar, la más alta da (3.1). Después se alterna.
- Anotación en cuadrados de 5 con diagonal, separando malas y buenas (9).

Lo que **no aplica** a una app 1 vs 1: señas, pica-pica, gallo, "sin ley de juego", corte manual.

## Decisiones a confirmar en la Fase 0 (el PDF no las resuelve)

Hacémelas como preguntas con opciones cerradas. Mi recomendación va marcada.
1. **Flor**: el PDF remite a la web de ASART y no la incluye. ¿Qué reglas de flor, contraflor y
   contraflor al resto usamos? (Recomendado: flor 3 puntos; contraflor 6; contraflor al resto = lo que
   le falta al que va ganando + 3 por flor; respuestas "con flor quiero" / "con flor me achico".)
2. **Partida a 15**: el PDF solo habla de 30. ¿Cuánto vale la falta envido a 15?
   (Recomendado: lo que le falta al que va ganando para llegar a 15.)
3. **Formato**: ¿un solo chico o al mejor de tres chicos como dice el PDF? (Recomendado: un chico,
   con opción de "mejor de 3".)
4. **Empate en el envido**: ¿gana el mano? (Recomendado: sí, es la práctica habitual.)
5. **Parda en segunda o tercera después de ganar primera**: ¿gana el que ganó primera?
   (Recomendado: sí.)
6. **Declarar el envido**: ¿el jugador elige qué número decir (puede mentir y se aplica la sanción del
   4.6.6) o la app lo calcula sola? (Recomendado: lo elige, con "son buenas" disponible.)

El resultado de la Fase 0 es un archivo `REGLAS.md`: cada regla con su artículo del PDF o con
"decisión de Eric", más una lista de casos de prueba. **Yo lo apruebo antes de programar.**

## La IA rival

### Principio
Todo lo que se puede calcular lo calcula el código: la IA es un algoritmo, no un modelo de lenguaje.
Juega limpio: **solo recibe lo que vería un humano en su silla** (sus cartas, las cartas jugadas, los
cantos, los puntos declarados y mostrados, el marcador). Nunca lee las cartas del rival ni el mazo.
Esto se garantiza con los tipos (la IA recibe un objeto "lo que ve el jugador X") y con un test.

### Qué tiene que saber hacer
1. **Deducir con lógica, como un jugador de verdad**: razona a partir de las cartas que el rival va
   tirando, de lo que cantó y de los puntos que declaró. **No simula manos al azar**: aplica reglas de
   deducción explícitas que se puedan leer y testear. Ejemplos:
   - El rival cantó 27 y tiró un 10 de espada: el 10 vale 0, así que para llegar a 27 le falta un
     7 de espada. Conclusión: casi seguro tiene el 7 de espada (salvo que haya mentido el envido).
   - El rival cantó 33 y tiró un 6 de copa: tiene el 7 de copa (6 + 7 + 20).
   - El rival dijo "son buenas" ante un 30: no tiene más de 30 de envido.
   - El rival cantó truco de entrada y tiró un 4: o se guarda cartas fuertes o está mintiendo.
   - **Envido alto**: 33 = 7 y 6 del mismo palo; 32 = 7 y 5; 31 = 7 y 4, **o** 6 y 5 (ahí no hay
     ningún 7). Con 31 a 33, dos de sus cartas son bajas para el truco (salvo que el 7 sea de espada
     o de oro) y le queda **una sola carta libre**, que puede ser brava.
   - **Descarte inicial**: si el rival abre con un 4, 5 o 6, probablemente se guarda algo fuerte para
     segunda o tercera, o no tiene nada y está "ensuciando" la mano. Es una pista, no una certeza.
   - **Matar con lo justo**: si la IA tira un 12 y el rival lo mata con un 3 en lugar de un ancho o
     un 7, probablemente ese 3 es su carta más alta. Pero un buen jugador hace justo eso para
     esconder el ancho: la certeza baja si el perfil del rival dice que suele esconder cartas.
   - Las pistas de comportamiento (cómo abre, cómo mata) siempre son "probable" o "posible", nunca
     "segura". Solo las cartas vistas y la aritmética del envido dan certeza.
   Cada deducción tiene un grado de certeza (segura, muy probable, posible), y la desconfianza (punto 4)
   baja la certeza de lo que se deduce de cantos que pueden ser mentira. Las cartas que ve en la mesa
   y en su mano descartan opciones con certeza total.
2. **Entender el marcador**: no piensa en puntos sueltos sino en **ganar el partido**.
   Un punto vale distinto según el tanteador: cerca del final, en malas o en buenas, si una falta
   envido define, si el rival está a un punto. Ejemplos: si el rival necesita 2 para ganar, no le
   regala un envido no querido; si va perdiendo por mucho, arriesga más.
3. **Mentir bien**: cantar envido o truco sin cartas cuando conviene (ganó primera, es mano, el rival
   mostró debilidad, el marcador lo permite). Con una frecuencia **mezclada**, para que no sea
   predecible.
3b. **Ir a la pesca**: tiene buen envido, no lo canta y tira su primera carta callada, esperando que
   el rival cante envido para subirle (real envido, falta envido) y cobrar más. Solo tiene sentido
   **si la IA es mano**: si es pie, al tirar su primera carta se termina el tiempo del envido
   (artículos 4.1.5 y 4.1.6) y pierde los puntos. Lo mismo con el truco: callarse con el ancho
   para que el rival cante y retrucarle. También detecta cuando **el rival** va a la pesca: si el
   rival es mano y tira callado una carta que no suma para el envido, la IA piensa dos veces antes
   de cantar envido con poco, porque le pueden subir.
3c. **Apurar y detectar que la apuran**: apurar es cantar de entrada, retrucar enseguida y subir la
   apuesta para que el otro se asuste y se vaya al mazo sin ver.
   - La IA apura cuando ve al rival flojo (tiró cartas bajas, no cantó, dijo "son buenas") o cuando
     el marcador lo obliga a no arriesgar.
   - La IA reconoce cuando la apuran: compara cuánto canta el rival con lo que después muestra. Si
     canta todo, todo el tiempo, sospecha que mucho es humo y lo aguanta más. Si casi nunca canta y
     de golpe canta vale cuatro, le cree.
   - Ejemplos para testear: un rival que cantó truco en las últimas 5 manos y mintió en 3 → la IA lo
     quiere con menos cartas que contra un rival que nunca canta.
3d. **Pensar como un campeón: nunca ser predecible**. Mentir, ir a la pesca y apurar son
   herramientas, no costumbres. La IA:
   - **No repite patrones**: en la misma situación no hace siempre lo mismo. Mezcla jugadas con
     probabilidades que dependen del contexto (nunca 0 % ni 100 % en las jugadas de engaño).
   - **Sabe qué imagen dio en la mesa** y juega contra ella. Si ya fue a la pesca dos veces y el
     rival lo vio, ahora canta directo. Si la vieron mentir, la próxima vez canta con cartas buenas
     para que le digan "quiero". Si el rival la cree mentirosa, miente menos; si la cree honesta,
     miente más.
   - **Elige el momento**: miente cuando la mentira es creíble (es coherente con las cartas que ya
     tiró y lo que cantó antes) y cuando el marcador permite el riesgo, no al azar.
   - **No cae en la trampa de su propio estilo**: la personalidad marca tendencias (Brian miente más
     que Carmelo), pero ninguna personalidad es tan fija que se pueda explotar siempre igual.
   - **Test**: un "jugador lector" automático que solo intenta adivinar la próxima jugada de la IA
     según lo que hizo antes en situaciones parecidas no debe acertar más de un porcentaje que
     acordamos.
3e. **Gestionar las apuestas y jugar las cartas**:
   - **Saber decir "no quiero"**: perder 1 o 2 puntos a tiempo suele valer más que aceptar un truco o
     retruco con cartas medias (un 2, un 3, un 7 falso) contra un rival agresivo o que viene leyendo
     bien. Lo decide con el marcador: el mismo "no quiero" puede ser correcto en malas y un error si
     el rival está a 2 puntos de ganar.
   - **Guardar o tirar la carta fuerte**: no siempre abre con el ancho. Lo guarda para matar en
     segunda o definir en tercera, o lo tira primero para ganar primera y forzar al rival. Varía
     según la mano, la posición (mano o pie) y su imagen en la mesa (punto 3d).
   - **Calma**: no se apura a cerrar el partido en las primeras manos; el partido suele definirse en
     la segunda mitad, y ajusta el riesgo a medida que se acerca el final.
   - **Adaptarse al formato**: juega distinto a 15 que a 30 y con flor que sin flor. A 15 cada punto
     pesa más y la falta envido aparece antes.
4. **Desconfiar de todo**: nunca toma un canto del rival como verdad. Arranca asumiendo que el rival
   miente bastante y **ajusta con evidencia**: cada vez que se ven cartas (envido mostrado, cartas
   jugadas hasta el final, cartas que el humano muestra) comprueba si el canto era mentira y actualiza
   su perfil del rival. Ese perfil dura **todo el partido** (no recuerda cartas de manos anteriores:
   no sirven porque se mezcla de nuevo; recuerda **comportamiento**). Nunca baja de un mínimo de
   desconfianza, aunque el rival haya sido honesto.
5. **No usa tiempos de reacción**: el humano los puede manipular y castigaría al que piensa. Por la
   misma razón, la IA no mira si el humano "duda" antes de cantar: solo lee lo que hace (qué canta,
   qué quiere, qué tira).
5b. **No se delata (control emocional)**: los gestos de la caricatura (sonrisa, ceño, gota de sudor)
   **nunca revelan la verdad** de su mano. Si un gesto apareciera solo cuando miente, el jugador
   aprendería a leerlo y la IA sería fácil de ganar. Los gestos son parte del engaño: a veces
   coinciden con la mano y a veces no, con la misma imprevisibilidad del punto 3d.
6. **Reaccionar a "mostrar cartas"**: si el humano le ganó mintiendo y lo muestra, la IA se "pica":
   sube su desconfianza y su agresividad por unas manos (con un límite, para no volverse explotable).
7. **Leer el estado emocional del rival** (lo profundo del truco): el marcador y lo que acaba de pasar
   cambian a las personas, y la IA lo deduce de cómo viene jugando el rival, sin verle la cara:
   - **Desesperado** (está cerca de perder, o muy atrás): canta más, miente más, se tira a la falta.
     La IA le cree menos a sus cantos y lo espera con cartas medias.
   - **Cómodo** (va ganando por mucho o está cerca de ganar): juega seguro y rara vez miente. La IA le
     cree más a sus cantos y lo presiona para sacarlo de la comodidad.
   - **Caliente** (acaba de perder una mano grande, lo engañaron o le mostraron las cartas): quiere
     revancha y suele cantar de más en las manos siguientes. La IA va a la pesca y aguanta.
   - **Confiado** (ganó varias manos seguidas): tiende a aceptar todo. La IA canta con cartas buenas
     para cobrarle caro.
   - Cada estado es una tendencia que se confirma o descarta con lo que el rival hace después, y se
     combina con el perfil de mentiras del punto 4.
   - La IA también **provoca** esos estados: gana una mano importante, la muestra o festeja (según la
     personalidad), y espera que el rival salga a buscarla.
8. **Siente por fuera, piensa por dentro**: la personalidad muestra emociones (Doña Rosa festeja,
   Brian se agranda, Carmelo ni se inmuta), pero **la decisión siempre es fría**. La IA no se
   desespera ni se calienta de verdad; solo lo actúa cuando le conviene. Lo de "picarse" del punto 6
   funciona igual: el enojo se muestra, pero el cambio de juego es calculado.

### Lo que la IA no puede ver (límites aceptados)
Un humano en un café ve caras, manos que tiemblan, risas que no se aguantan. La IA de esta app no:
no mira la cámara, no mide tiempos de respuesta y no escucha. Está bien así. **Todo lo que no se
puede ver se compensa con lo que sí se puede deducir**: las cartas tiradas, los cantos, los puntos
declarados, el marcador y la historia del partido. Si en alguna fase aparece una forma nueva de leer
al rival que respete estas reglas, proponémela antes de implementarla.

### Pruebas del estado emocional
- Mismo canto de truco, dos situaciones: rival a 1 punto de perder vs. rival ganando cómodo. La IA
  tiene que querer con menos cartas contra el desesperado.
- Rival que acaba de perder un vale cuatro mintiendo: en la mano siguiente la IA aumenta su
  disposición a ir a la pesca.

### Dificultades y personalidades
- La **dificultad** decide qué habilidades usa. Todo lo de esta sección es el nivel experto; los
  otros dos usan solo una parte, a propósito:
  - ***Dominguero*** (principiante): conoce las reglas y nunca juega ilegal. Juega sus cartas y
    canta según lo que tiene, con deducciones simples (solo cartas vistas). Miente poco y de forma
    obvia, comete errores de vez en cuando (tira el ancho de entrada, quiere con cartas flojas). No
    va a la pesca, no apura, no lee el estado del rival ni recuerda cómo jugaste.
  - ***Canchero*** (intermedio): suma la deducción por envido y por cartas tiradas, tiene en
    cuenta el marcador, sabe decir "no quiero", miente con criterio y a veces va a la pesca. Tiene
    un perfil simple de cuánto mentís. No juega contra su propia imagen ni lee tu estado emocional.
  - ***Taita del Cafetín*** (experto): todo lo de esta sección, al máximo: deducción completa con
    grados de certeza, desconfianza que se ajusta, pesca, apurar y detectar que lo apuran,
    imprevisibilidad y juego contra su imagen (3d), gestión de apuestas (3e), lectura del estado
    emocional (7) y decisiones en frío (8).
  - Ningún nivel hace trampa: la diferencia es cuánto piensa, nunca cuánto ve.
  - Antes de programar, mostrame una tabla "habilidad × nivel" para aprobarla.
- La **personalidad** cambia el estilo, no el conocimiento: agresividad, frecuencia de mentira,
  tolerancia al riesgo, cuánto se pica. Don Carmelo (paciente, difícil de engañar), La Turca (fría,
  esconde las cartas altas en primera), El Pibe Brian (miente mucho, presiona), Doña Rosa (muy
agresiva en las malas).
- Respeta la cortesía del 5.9.

### Cómo se prueba
- Casos concretos: con 33 acepta falta envido; con un 4 en tercera no canta truco (cortesía); con el
  rival a un punto de ganar no tira envidos baratos; nunca hace jugadas ilegales.
- Un test por cada regla de deducción (ejemplo: "cantó 27 y tiró el 10 de espada" → deduce el 7 de
  espada como muy probable).
- Partidos automáticos IA contra IA (miles, solo para medir, no para decidir): Taita le gana a
  Canchero, Canchero a Dominguero y todas a un jugador al azar, con porcentajes mínimos que acordamos.
  **Decisión de Eric (Fase 2)**: el truco también es suerte en las cartas que te tocan, así que no
  se exige el 60% entre niveles. Mínimos del torneo (`npm run test:torneo`, 400 partidos):
  Dominguero 75% contra el azar, Canchero 55% contra Dominguero y Taita 52% contra Canchero.
- Test de juego limpio: la IA no puede acceder a cartas ocultas.
- Cada decisión tarda como máximo lo que acordemos (por ejemplo 1,5 segundos en un celular modesto) y
  muestra una pausa breve de "pensando" para no responder en forma instantánea y robótica.

## Mezcla justa y partidas reproducibles

- Se mezcla con el generador de azar seguro del navegador (`crypto.getRandomValues`, con el método
  Fisher-Yates), nunca con `Math.random`. En el modo online mezcla el servidor.
- Un test estadístico comprueba que, en muchas mezclas, todas las cartas salen con la misma frecuencia
  en cada posición.
- Cada partida guarda la **semilla** de la mezcla y la lista de jugadas, para poder reproducirla
  exacta si aparece un error ("la IA hizo algo raro en la tercera mano"). En el modo online la semilla
  solo la conoce el servidor hasta que termina la mano.

## Experiencia del jugador

- **Resumen de cada mano**: al terminar, qué se cantó, qué se quiso o no, quién ganó cada ronda y
  cuántos puntos sumó cada uno, citando la regla cuando haga falta. Así el jugador entiende por qué
  el otro sumó lo que sumó.
- **Guardar la partida contra la IA**: si se cierra la app, se retoma donde quedó.
- **Estadísticas**: partidos ganados y perdidos por rival y por dificultad.
- Lo que se guarda en el dispositivo tiene versión, para poder migrarlo sin perder datos si cambia
  la estructura, y backup antes de cualquier cambio de esa estructura (regla del CLAUDE.md).

## Multijugador online

**Supabase** en lugar de PeerJS. Motivos: con PeerJS uno de los celulares reparte y puede ver las
cartas del otro, depende de un servidor público que se cae y algunas conexiones no se establecen.
- El servidor reparte y valida cada jugada (Edge Function) usando **el mismo motor de reglas** que
  el juego offline.
- Cada mano oculta se guarda en Postgres con RLS: cada jugador solo puede leer sus cartas.
- Realtime avisa al otro jugador de cada jugada. Si se corta la conexión, al volver se retoma desde
  el estado guardado.
- Sala con código corto para invitar. Login anónimo de Supabase (sin registro).
- Plazo para responder online (a definir) para que nadie congele la partida.
- Revancha con un toque al terminar.
- Frases rápidas predefinidas ("¡Quiero!", "¡Bien jugado!", frases de cancha), sin chat libre, para
  no necesitar moderación.
- Aviso: el plan gratis de Supabase pausa el proyecto después de una semana sin uso. Proponeme cómo
  manejarlo (mensaje claro en la app si el servidor no responde, y cómo reactivarlo).
- Claves según el CLAUDE.md: service role solo en el servidor, todo en `.env`, nunca hardcodeado.

## Diseño visual

Usar la skill `prompt-diseno` (los 13 puntos y las dos pasadas) y `frontend-design`. Además, este
proyecto tiene instaladas en `.claude/skills/`: `game-feel` (para los niveles de efectos, la
vibración y las opciones de accesibilidad), `gestures` (para arrastrar cartas y el relojeo) y
`card-game` (en la Fase 1, para la mezcla con semilla, sus tests y que cada carta esté en un solo
lugar a la vez; lo de mazos armables y "deckbuilders" no aplica al truco). El diseño es
tan importante como el motor: el juego tiene que ser atrapante y divertido, no solo correcto.

- **Concepto**: una mesa de café notable a las 2 de la mañana bajo una lámpara.
  Sí: cálido, pícaro, artesanal. No: casino, neón, plástico.
- **Cuidado con lo genérico**: "cálido y vintage" cae fácil en el estilo típico de diseño hecho con
  IA (fondo crema, letra con serifa, acento terracota). **Prohibido.** La paleta sale de los
  materiales reales de la mesa: paño verde, madera oscura, luz amarilla de lámpara y los colores
  propios del fileteado (rojo bermellón, verde, amarillo y celeste sobre fondo negro). Antes de
  diseñar, buscá qué otros rasgos se consideran hoy genéricos y evitalos.
- **La audacia en un solo lugar**: el momento memorable del juego es **el canto y la revelación**.
  Ejemplo: falta envido querida → los dos dan vuelta sus cartas de envido de a una, con suspenso, y
  el número aparece al final. Ese momento recibe el mayor trabajo de diseño; el resto de la
  interfaz acompaña en silencio. Antes de terminar, sacá un adorno que no sirva.
- **Efectos proporcionales a lo que está en juego**: cada evento tiene un nivel, y todos los efectos
  de ese nivel se disparan juntos (sonido, movimiento, vibración, partículas), para que el drama
  crezca con la apuesta:
  - Nivel 1: tirar una carta común, cantar envido.
  - Nivel 2: matar con un bravo, ganar una ronda, truco querido.
  - Nivel 3: retruco o vale cuatro querido, ganar la mano.
  - Nivel 4: falta envido o contraflor querida, ganar el partido.
  La vibración de pantalla y las pausas dramáticas son las más fuertes: se reservan para los niveles
  3 y 4. Opciones en ajustes para bajar la vibración y los destellos.
- **Las cartas siguen el dedo**: mientras se arrastra, la carta va pegada al dedo, sin retraso ni
  suavizado. Al soltarla, sale con la velocidad que llevaba (física de resorte), y se puede volver a
  agarrar en el aire. Lo mismo para el relojeo. Nada que se pueda tocar usa animaciones fijas
  que no se puedan interrumpir.
- **Tipografía**: una o dos familias, con funciones claras. La letra estilo fileteado va solo en
  títulos y carteles de canto, con licencia verificada; el resto usa una letra muy legible en
  celular. Sin etiquetas en mayúsculas por todos lados.
- **Textos en la voz de la mesa**: los botones dicen el canto exacto ("Truco", "Quiero",
  "No quiero", "Me voy al mazo"). El mismo nombre en todo el flujo. Los errores dicen qué pasó y
  cómo seguir ("Se cortó la conexión con Juan. Esperando que vuelva…"), sin disculpas ni vaguedades.
- **Celular primero**: respetar el notch y las barras del sistema (zonas seguras), funcionar al girar
  la pantalla, y las pantallas que se abren encima (ajustes, resumen de mano) se apilan sobre la
  mesa y al cerrarlas se vuelve exactamente donde estabas.
- **Protagonista**: tu mano de cartas y el centro de la mesa. Los botones de canto, grandes y abajo,
  al alcance del pulgar. Todo lo demás acompaña.
- **Referencias** (tomar el criterio, no copiar): elegir 2 a 4 juegos reales por un aspecto concreto
  cada uno (por ejemplo, cómo dan sensación de peso a las cartas o cómo construyen una mesa con
  personajes) y el fileteado porteño tradicional para ornamentos. Justificar cada una.
- **Assets realistas**:
  - Baraja española: buscar una versión SVG o de alta resolución de **dominio público o con licencia
    libre** y verificar la licencia. No dibujar los 40 naipes a mano en código.
  - Fileteado: usarlo en marcos, dorso de cartas y títulos, no en todos lados.
  - **Imágenes entregadas por Eric** (en la raíz del proyecto, PNG de ~3 MB cada una):
    - Personajes para que el jugador elija con quién jugar: `boxeador`, `boxeadora`, `cajetilla`,
      `cientifica`, `estibador`, `maestra`, `realeza`, `tanguero`. Todos son retratos en caricatura
      con marco fileteado, fondo negro y sol de mayo; `cientifica` es distinta (fondo de laboratorio,
      átomo en lugar del sol).
    - `logo principal.png`: para la pantalla de inicio (entrar con un usuario o crear uno nuevo).
    - `logointerno.png`: logo para el interior de la app.
    - Antes de usarlas: convertirlas a un formato liviano (WebP en varios tamaños) para que la app
      cargue rápido en el celular.
    - **Decisión de Eric**: la cara del rival de la IA sale al azar entre los retratos (sin repetir
      el que eligió el jugador), así se usan todos. Falta definir cómo se combina con las cuatro
      personalidades.
    - **Usuarios (Decisión de Eric, en dos etapas)**: Fase 3, perfil guardado en el celular (nombre,
      personaje y estadísticas) con la pantalla "Entrar / Nuevo usuario" y el logo principal.
      Fase 5, cuentas reales con Supabase Auth junto con el online; "Crear cuenta" se lleva el
      perfil local y sus estadísticas sin perder nada.
    - La paleta de la app tiene que salir de estas imágenes: negro de fondo, amarillo y rojo del
      fileteado, celeste y blanco de las cintas.
- **Ambiente y detalles**: luz cenital y viñeta, cartas con peso (elevación al tocar, sombra), "relojeo"
  de cartas, anotador de fósforos en cuadrados de 5. Cada animación tiene que
  informar algo (de quién es el turno, quién ganó la ronda, cuántos puntos se sumaron) y todo respeta
  la opción del sistema de reducir movimiento.
- **Estados**: tu turno, turno del rival, la IA "pensando", esperando al amigo, amigo desconectado,
  error de conexión, fin de mano (con "mostrar cartas" para boquear), fin del partido.
- **Accesibilidad**: contraste suficiente sobre el paño verde, objetivos táctiles grandes, foco
  visible, jugable con lector de pantalla en lo básico.
- Primera pasada: plan con colores por función, tipografías por función, concepto y boceto en texto de
  cada pantalla. **Me lo mostrás antes de programar.**
- Segunda pasada: construir y revisar con capturas en notebook y celular (375 px).

## Sonido y voces

- Efectos: barajar, deslizar sobre el paño, golpe seco, fósforos, murmullo de café. Volumen y mute
  independientes para efectos, voces y ambiente.
- Voces: la voz del navegador `es-AR` no existe en muchos dispositivos y suena robótica. Proponeme
  opciones (grabar frases, generarlas una sola vez con un servicio de voz de calidad y guardarlas como
  archivos) con costo y licencia de cada una.
- Globos de diálogo con todos los cantos y frases de cancha propias de cada personaje.

## Stack

React + TypeScript + Vite. Animación y estilos: proponeme la librería y verificá la versión estable
actual en la documentación oficial antes de usarla. Tests: Vitest para el motor y la IA, Playwright
para la interfaz. PWA con manifest y service worker (el modo contra la IA funciona sin internet).

## Fases

0. **Reglas**: leer el PDF, hacerme las preguntas de "Decisiones a confirmar", escribir `REGLAS.md`
   con casos de prueba. Termina cuando lo apruebo.
1. **Motor de reglas**: funciones puras, sin interfaz, con tests de cada caso de `REGLAS.md`
   (pardas, falta envido a 15 y 30, flor, mazo, sanciones), mezcla justa con semilla y su test
   estadístico. Más una mesa mínima en el navegador para
   jugar contra un rival que juega al azar y comprobar que todo anda.
2. **IA**: deducción, marcador, mentira, desconfianza, dificultades y personalidades, con los tests
   y simulaciones de arriba.
3. **Diseño**: primera pasada (plan para aprobar) y segunda pasada (construcción), con capturas.
4. **Sonido y voces**.
5. **Online** con Supabase.
6. **PWA instalable, deploy y CI en GitHub**.

Empezá por la **Fase 0**: leé el reglamento y haceme las preguntas. No escribas código todavía.
