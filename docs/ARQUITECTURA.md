# Arquitectura

## Resumen

- **Una página, sin servidor propio.** Todo el juego es HTML + JS en el navegador. Para la sala en vivo usa la
  plataforma donde corre: el runtime de artifacts de claude.ai o Supabase Realtime (en Netlify).
- **El moderador es la única fuente de verdad.** Aplica las reglas con un motor puro (`src/core/game.js`) y reparte
  el estado completo. Los jugadores solo piden acciones.
- **Un solo HTML por destino.** `npm run build` junta los módulos con esbuild y los incrusta en un HTML: así se puede
  publicar tal cual como artifact o en cualquier hosting estático.

```mermaid
flowchart LR
  subgraph Moderador["Pantalla del moderador"]
    UI1[ui/*] --> SYNC1[net/sync.js]
    SYNC1 --> ENGINE[core/game.js<br/>motor de reglas]
    ENGINE --> BANK[core/bank.js<br/>sorteo de preguntas]
  end
  subgraph Plataforma["Sala en vivo"]
    ROOM[(claude.ai room<br/>o Supabase Realtime)]
  end
  subgraph Jugador["Pantalla de cada jugador"]
    UI2[ui/*] --> SYNC2[net/sync.js]
  end
  SYNC1 -- "state (completo, cada cambio + cada 2,5 s)" --> ROOM --> SYNC2
  SYNC2 -- "act (pick / answer, con reintentos)" --> ROOM --> SYNC1
  SYNC2 -- "presencia (pid, nombre, avatar, color)" --> ROOM
```

## Estructura del código

```
src/
  config.js            Reglas y tiempos (segundos, bono, puntajes, nombres de equipos).
  data/questions.js    Preguntas generales y armado del tablero con el contenido del equipo.
  core/                Lógica pura, sin DOM ni red. Se prueba con node --test.
    text.js            Normalizar nombres, escapar HTML.
    bank.js            Ids del banco, sorteo, regla "sobre sí mismo".
    look.js            Avatares y colores de los jugadores (listas cerradas, validadas).
    game.js            Estado de la partida y motor del moderador.
  net/sync.js          Protocolo moderador ↔ jugadores sobre la sala de la plataforma.
  platform/storage.js  Identidad y preferencias en localStorage.
  ui/                  Interfaz.
    views.js           Plantillas HTML (funciones puras: contexto → texto).
    render.js          Dibuja solo lo que cambió, animaciones, reloj.
    events.js          Clics, formularios y atajos de teclado.
    sound.js           Música y efectos con WebAudio (sin archivos).
    effects.js         Confeti, avisos y anuncios para lectores de pantalla.
    qr.js              QR del link de jugadores.
  app.js               Contexto compartido (estado actual, identidad, conexión).
  main.js              Arranque.
  index.html           Plantilla de la página.
  styles.css           Estilos.
content/
  example.js           Contenido de ejemplo (ficticio): asistentes, apodos, categoría propia, preguntas del equipo.
  private.js           Contenido real del equipo. No se sube al repo (.gitignore).
adapters/
  supabase-room.js     window.claude para Netlify, sobre Supabase Realtime.
  mod-key.js           Verificación de la clave del moderador (SHA-256).
scripts/               build, servidor local y generador de docs/PREGUNTAS.md.
tests/unit/            Motor, banco y clave (node --test).
tests/e2e/             Partidas con varias pantallas (Playwright).
```

Las dependencias van en una sola dirección: `ui → net → app → core → data/config`. `core/` y `data/` no usan nada del navegador.

## Contrato con la plataforma

El juego solo usa `window.claude.use(nombre)`, que da claude.ai. El adaptador de Supabase implementa lo mismo:

| Capacidad | Qué usa el juego                                                       | claude.ai                       | Netlify (adaptador)                        |
| --------- | ---------------------------------------------------------------------- | ------------------------------- | ------------------------------------------ |
| `room`    | `presence(patch)`, `onPeers(fn)`, `emit(topic, data)`, `on(topic, fn)` | Sala del artifact               | Canal `trivia-<sala>` de Supabase Realtime |
| `db`      | `doc("game/state").get()/set()` (solo el moderador)                    | Base del artifact               | `localStorage` del moderador, por sala     |
| `user`    | `isOwner()`                                                            | Dueño del artifact              | `?moderador=<clave>` con SHA-256 correcto  |
| `joinUrl` | Link para jugadores (QR y "Copiar link"). Opcional.                    | No existe (no se muestra el QR) | La URL sin la clave, conservando `?sala=`  |

Sin `window.claude` (abrir el HTML suelto) la página queda como moderador en **modo pantalla única**.

## Estado de la partida

El moderador guarda todo en un objeto plano (`GameState` en `src/core/game.js`) que viaja completo por la red:

| Campo                          | Qué es                                                                                                    |
| ------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `v`, `gid`                     | Versión (sube con cada cambio) e id de la partida. Los jugadores aceptan solo `v` mayor o un `gid` nuevo. |
| `phase`, `mode`                | `lobby → board → question → reveal → …→ end`; `mode` = `board` o `rapid`.                                 |
| `players`, `teams`             | Jugadores `{id, name, avatar?, color?}` y los ids de cada equipo (`A`, `B`) en orden de turno.            |
| `turn`                         | Turno global. Par = equipo A, impar = B; dentro del equipo rota con `floor(turn / 2)`.                    |
| `used`                         | Casillas jugadas: `"cg-10" → { team, ok }`.                                                               |
| `cur`                          | Pregunta en juego: casilla, id, quién responde, respuesta, bono, tiempo.                                  |
| `gameQ`, `seen`                | Preguntas de esta partida / de todas las partidas (para no repetir).                                      |
| `scores`, `stats`              | Puntos por equipo y estadísticas por jugador (aciertos, puntos, mejor tiempo).                            |
| `late`, `kicked`, `rapidCount` | Quién entró tarde, a quién sacó el moderador, preguntas de la ronda relámpago.                            |

```mermaid
stateDiagram-v2
  [*] --> lobby
  lobby --> board: Comenzar juego
  board --> question: el jugador de turno elige casilla
  question --> reveal: responde / se acaba el tiempo / ✓ ✗ del moderador
  reveal --> board: Siguiente turno
  reveal --> question: Ronda relámpago (siguiente pregunta)
  reveal --> end: tablero completo / fin de la ronda
  board --> end: Terminar juego
  end --> lobby: Nueva partida
```

## Protocolo

```mermaid
sequenceDiagram
  participant J as Jugador de turno
  participant S as Sala
  participant M as Moderador
  participant O as Otros jugadores
  J->>S: act { type: "pick", key: "vf-10", turn, n }
  S->>M: act
  M->>M: valida (turno, fase, casilla) y sortea pregunta
  M->>S: state (v+1)
  S->>J: state
  S->>O: state
  J->>S: act { type: "answer", choice, turn, n }
  S->>M: act
  M->>M: corrige, suma puntos + bono
  M->>S: state (v+1)
  Note over M,S: además reenvía el estado cada 2,5 s
```

Decisiones:

- **Estado completo en vez de diferencias.** El estado pesa pocos KB; mandar todo hace que un mensaje perdido se
  arregle solo con el siguiente (o con el latido de 2,5 s) y que quien entra tarde quede al día de inmediato.
- **Reintentos idempotentes.** Cada acción lleva un número `n`; el jugador la reenvía cada 0,7 s hasta ver en el
  estado que llegó, y el moderador ignora las repetidas.
- **El reloj de cada pantalla empieza cuando le llega la pregunta**, y el moderador da 1,2 s de margen. Así la
  latencia no castiga a nadie.
- **La presencia de Supabase lleva solo lo liviano** (pid, nombre, avatar, color): Supabase limita la frecuencia de
  la presencia, así que el estado va por mensajes.
- **Avatar y color viajan como ids** (`robot`, `coral`) y se validan contra listas cerradas (`core/look.js`): nada
  que llegue por la red se pone tal cual en el HTML ni en un `style`.

## Pruebas

| Tipo      | Dónde        | Qué cubre                                                                                                                                                                                                      |
| --------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unitarias | `tests/unit` | Motor (turnos, puntaje, bono, tiempo, ronda relámpago, entradas tarde), sorteo, apodos, validación del estado, clave del moderador y el banco de preguntas (formato, sin repetidas, alternativas suficientes). |
| E2E       | `tests/e2e`  | Partidas con moderador y jugadores en contextos de navegador separados, conectados por una sala simulada (`tests/e2e/harness.js`). Incluye una partida completa de principio a fin.                            |

La sala simulada reproduce el contrato de `window.claude`, así las pruebas corren sin internet y en CI. La conexión
real con Supabase se prueba a mano antes de publicar (ver README).

## Build

`scripts/build.mjs` empaqueta `src/main.js` con esbuild (IIFE, minificado) y lo incrusta junto con `styles.css` en
`src/index.html`. Para Netlify además empaqueta `adapters/supabase-room.js` (con `@supabase/realtime-js`) y lo
inserta antes del juego, con la URL, la llave pública y el hash de la clave del moderador.

## Contenido del equipo

Lo que identifica a un equipo (nombres, apodos, una categoría propia y las preguntas sobre sus personas) no vive en
el código: se importa como `#content`, un alias definido en `package.json` (`"imports"`).

- Sin condiciones, `#content` apunta a `content/example.js` (datos inventados). Así funcionan el repo recién clonado,
  las pruebas y CI.
- `scripts/build.mjs` agrega la condición `private-content` si existe `content/private.js`, y entonces el juego
  publicado usa el contenido real. `npm run test:private` corre las pruebas unitarias con ese contenido.
