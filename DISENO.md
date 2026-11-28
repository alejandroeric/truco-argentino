# Diseño visual: primera pasada (Fase 3)

Plan para aprobar **antes de programar** (skill `prompt-diseno`, punto 13). Cuando Eric lo apruebe,
se construye y se revisa con capturas en notebook y celular.

---

## 1. Brief

- **Qué es**: Truco Argentino mano a mano, instalable en el celular, contra la máquina (y online en
  la Fase 5).
- **Para quién**: argentinos que ya saben jugar y quieren la mesa del café en el bolsillo.
- **Tarea principal**: jugar una mano rápido, leer bien las cartas y cantar con un dedo.
- **Dispositivo principal**: celular en vertical, desde 375 px de ancho. También notebook.
- **Tono**: de mesa de café. Pícaro, con picardía porteña, nunca infantil ni de casino.

## 2. Concepto

**"La mesa del fondo del café, a las dos de la mañana, bajo un cartel fileteado."**

El paño verde es el escenario. Todo lo que está fuera de la mesa (menús, marcos, carteles de canto)
se comporta como un **cartel fileteado pintado a mano**: fondo negro, filetes amarillos y rojos,
cintas celestes y blancas. Así lo hacen los retratos y logos de Eric, y de ahí sale la regla.

- **Sí**: cálido, pícaro, artesanal.
- **No**: casino, neón, plástico.

## 3. Referencias (tomar el criterio, no copiar)

| Referencia | Qué se toma |
|---|---|
| **Balatro** | Efectos proporcionales a lo que está en juego: una jugada chica casi no se mueve, una grande sacude la mesa. Las cartas tienen peso. |
| **Inscryption** | El rival como personaje sentado del otro lado de la mesa, con presencia, y la mesa como único escenario. |
| **Hearthstone** | El arrastre de cartas que sigue al dedo y el impacto al soltarlas. |
| **Fileteado porteño** (Martiniano Arce, Alfredo Genovese) | El lenguaje de los ornamentos: espirales, hojas de acanto, cintas, contorno negro y sombra de volumen. Solo en marcos y carteles, nunca en todos lados. |

## 4. Colores por función

Salen de los retratos y logos de Eric, no de una paleta inventada.

| Función | Color | Dónde |
|---|---|---|
| Fondo de cartel | Negro filete `#0D0C0B` | Menús, marcos, hoja de resumen. Es el negro de los carteles. |
| Mesa | Verde paño `#1E4A34`, con viñeta más oscura en los bordes | El escenario del juego. |
| Madera | Marrón `#5B3A22` | Borde de la mesa. |
| Acción principal | Amarillo filete `#F2B53A` | Botones de canto, carta que se puede jugar, turno propio. |
| Peligro | Rojo bermellón `#B92B22` de fondo, `#E5584D` como texto sobre negro | "Me voy al mazo", puntos perdidos, sanciones. |
| Información | Celeste cinta `#8DC0EC` | Turno del rival, avisos, foco con teclado. Es el celeste de la bandera, un punto más claro para que se lea sobre el paño. |
| Texto | Blanco hueso `#F3EAD8` | Texto sobre negro y sobre paño. |
| Cara de carta | Marfil `#F7F0E1` | Solo el fondo de los naipes. |

- **Significados fijos**: amarillo = "podés hacer esto", rojo = "perdés", celeste = "le toca al
  otro / información". Siempre igual en toda la app.
- **Evitado a propósito**: fondo crema con acento terracota, violeta/índigo, degradés decorativos
  y el negro "tintado" de plantilla.
- **Contraste verificado** (WCAG 2.2 AA, 4,5:1): blanco hueso sobre negro 16,4 · sobre paño 8,4 ·
  sobre rojo 5,1; amarillo sobre negro 10,7 · sobre paño 5,5; negro sobre amarillo 10,7;
  celeste sobre paño 5,2 · sobre negro 10,1; rojo texto sobre negro 5,4. El rojo `#D3362B` y el
  celeste `#74ACDF` originales no pasaban: se ajustaron un punto.

## 5. Tipografía por función

| Función | Familia | Por qué |
|---|---|---|
| Títulos y carteles de canto ("¡TRUCO!", "Envido") | **Milonga** (Google Fonts, licencia OFL) | Está hecha con elementos del fileteado porteño. Solo en tamaños grandes. |
| Interfaz, botones, textos | **Archivo** (Omnibus-Type, Buenos Aires, licencia OFL) | Fundición porteña, muy legible en pantallas chicas, tiene números de ancho fijo para el marcador. Evita la fuente genérica que usan todas las apps hechas con IA. |

- Escala: 13 / 15 / 18 / 24 / 32 / 48 px. Renglones de hasta 60 caracteres.
- Las fuentes se guardan dentro de la app (no se piden a Google), así funcionan sin internet.
- Sin etiquetas en mayúsculas por todos lados: las mayúsculas quedan para los carteles de canto.

## 6. Pantallas (bocetos en texto, celular vertical)

### 6.1 Inicio: "¿Quién juega?"
```
┌───────────────────────────┐
│   [ logo principal ]      │
│                           │
│  ┌─────────────────────┐  │
│  │ (retrato) Eric      │  │  ← perfiles guardados en el celular
│  │  12 ganados · 8 perd│  │
│  └─────────────────────┘  │
│  ┌─────────────────────┐  │
│  │ (retrato) Invitado  │  │
│  └─────────────────────┘  │
│                           │
│  [ + Nuevo jugador ]      │
└───────────────────────────┘
```
Vacío (primera vez): solo el logo y "Crear mi jugador".

### 6.2 Nuevo jugador
Nombre → grilla de los 8 retratos (2 columnas, tocar para elegir, el elegido con filete
amarillo) → reverso de las cartas (los disponibles) → "Crear y entrar".

### 6.3 Menú
```
┌───────────────────────────┐
│ [logo interno]   (tu cara)│
│                           │
│ [ Jugar contra la máquina]│ → dificultad, a 15 o 30, con o sin flor
│ [ Jugar online ]  Pronto  │ → deshabilitado hasta la Fase 5
│ [ Mis estadísticas ]      │
│ [ Ajustes ]               │ → reverso, vibración, reducir movimiento
└───────────────────────────┘
```

### 6.4 La mesa (protagonista: tu mano y el centro del paño)
```
┌───────────────────────────┐
│ (cara rival) El Tanguero  │ ← apodo; "pensando…" cuando decide
│      🂠 🂠 🂠              │ ← sus cartas boca abajo (reverso elegido)
│ ┌─ fósforos ─┐            │
│ │Vos  |||||  │  Mano 4    │ ← anotador de fósforos en cuadrados de 5
│ │Él   |||    │            │
│ └────────────┘            │
│    1ª     2ª     3ª       │ ← las cartas jugadas, rival arriba, vos abajo
│   [ ]    [ ]    [ ]       │
│   [ ]    [ ]    [ ]       │
│                           │
│   ╭──╮ ╭──╮ ╭──╮          │ ← tus cartas, grandes, en abanico
│   │7 │ │1 │ │3 │          │   (arrastrar al centro o tocar dos veces)
│   ╰──╯ ╰──╯ ╰──╯          │
│ [Envido][Truco][Mazo]     │ ← cantos al alcance del pulgar
└───────────────────────────┘
```
- Luz cenital: un círculo de luz cálida sobre el centro del paño y los bordes en penumbra.
- Cantos: un cartel fileteado aparece en el centro con el canto ("¡QUIERO RETRUCO!").

### 6.5 El momento memorable: la revelación
Cuando se quiere un envido grande o una falta, la mesa se oscurece, aparecen las cartas de envido
de los dos y se dan vuelta **de a una**; el número se suma en vivo y al final aparece el ganador.
Es el único momento con este nivel de efecto. Se puede saltear tocando la pantalla.

### 6.6 Resumen de mano
Hoja que sube desde abajo (sobre la mesa): de dónde salió cada punto, "Qué pensó el rival",
"Mostrar cartas" y "Repartir". Al cerrarla se vuelve exactamente a la mesa.

### 6.7 Fin del partido
Retrato del ganador grande con cartel fileteado ("¡Ganaste el partido!"), resultado de los chicos
y "Revancha" / "Volver al menú".

## 7. Componentes y técnica

| Componente | Técnica |
|---|---|
| Retratos, logos, caras y reversos de cartas | Imágenes de Eric convertidas a WebP en 3 tamaños con un script (paquete `sharp`, solo para desarrollo). Los originales PNG no se suben a la app. |
| Paño, viñeta y luz cenital | CSS (degradados) con una textura sutil generada en SVG. |
| Anotador de fósforos | SVG: cada fósforo es una pieza; se dibujan en cuadrados de 5. |
| Carteles de canto y marcos | SVG con filete simple + Milonga. |
| Movimiento | Librería **Motion 14.14**: arrastre 1:1, resortes interrumpibles, niveles de efecto (skills `gestures` y `game-feel`). |

## 8. Interacción y estados

- **Jugar una carta**: arrastrarla hacia el centro, o tocarla dos veces. Mientras se arrastra va
  pegada al dedo; al soltarla sale con la velocidad que llevaba. Si se suelta fuera de la zona,
  vuelve rápido a la mano.
- **Relojeo**: mantener apretada una carta la levanta y la inclina un poco, como mirándola de canto.
- **Estados**: tu turno (tus cartas con borde amarillo), turno del rival (su retrato con "pensando…"
  en celeste), canto pendiente (cartel en el centro y solo los botones de respuesta), fin de mano,
  fin de partido, sin perfiles (pantalla de bienvenida), imágenes cargando (silueta de la carta),
  error al guardar ("No se pudo guardar tu jugador en este celular. Revisá que tenga espacio libre.").
- **Botones**: dicen el canto exacto ("Quiero retruco", "Me voy al mazo").

## 9. Movimiento con propósito

| Nivel | Eventos | Efecto |
|---|---|---|
| 1 | Tirar una carta común, cantar envido | Sonido y un deslizamiento corto |
| 2 | Matar con un bravo, ganar una ronda, truco querido | Golpe de la carta y destello breve |
| 3 | Retruco o vale cuatro querido, ganar la mano | Vibración suave de la mesa |
| 4 | Falta envido o contraflor querida, ganar el partido | Pausa dramática, vibración fuerte, revelación |

Con "reducir movimiento" del sistema, todo se reemplaza por cambios de opacidad cortos. Hay
opciones en Ajustes para bajar la vibración y los destellos (máximo 3 destellos por segundo).

## 10. Piso de calidad

- WCAG 2.2 nivel AA (la versión vigente; la 3.0 sigue en borrador): contraste 4,5:1, foco visible
  con teclado, botones de al menos 44 px (la norma pide 24), etiquetas para lector de pantalla
  ("Tu carta: 7 de espada").
- Celular primero (375 px), zonas seguras del notch, vertical.
- Todo funciona sin internet contra la máquina.

## 11. Cómo se divide la Fase 3

1. **3a**: imágenes optimizadas, perfil local, pantallas de inicio, nuevo jugador y menú.
2. **3b**: la mesa con diseño (paño, retrato rival, fósforos, carteles de canto, cartas).
3. **3c**: movimiento y efectos (arrastre, relojeo, niveles, revelación).
4. **3d**: revisión en navegador (capturas en celular y notebook), accesibilidad y pulido.

Mientras Eric genera las cartas, la mesa usa caras provisorias hechas en SVG (número y palo),
que se reemplazan cuando lleguen las imágenes.

## 12. Pendientes de Eric

- **Reversos de cartas**: no estaban en la carpeta.
- **Las 40 caras**: generarlas con el pedido de la sección 13 y revisar **una por una** la
  cantidad de elementos (las IA de imágenes suelen dibujar 6 copas en el 7 de copas).
- **La científica**: es la única con fondo de laboratorio y átomo; si se quiere uniformidad,
  rehacerla con fondo negro y sol de mayo.

## 13. Pedido sugerido para generar las cartas

Generar cada carta por separado, todas con el mismo pedido base:

> Naipe de baraja española, carta vertical de proporción 2:3 (1024 × 1536), fondo marfil liso,
> borde fileteado porteño fino en amarillo, rojo y celeste sobre negro, como los retratos.
> Número grande en las esquinas superior izquierda e inferior derecha. Estilo pintura de filete,
> contornos negros, colores planos. **[CARTA]**. Sin texto adicional, sin marcas de agua.

Donde **[CARTA]** es, por ejemplo:
- "El 7 de copas: exactamente siete copas, dispuestas como en la baraja española tradicional."
- "La sota de bastos: un paje de pie sosteniendo un basto."
- "El caballo de oros: un jinete a caballo sosteniendo una moneda de oro."
- "El rey de espadas: un rey con corona sosteniendo una espada."
- "El as de espadas (el macho): una espada grande y ornamentada en el centro."

Palos: espadas, bastos, oros, copas. Números: 1 a 7, sota (10), caballo (11), rey (12).
