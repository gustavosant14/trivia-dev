# Cómo funciona el moderador

El moderador es la pantalla que **manda el juego**: arma los equipos, abre cada pregunta, controla el tiempo,
valida las respuestas en voz alta y reparte el marcador a todos. Los jugadores solo piden cosas ("quiero esta
casilla", "respondo B") y el moderador decide si valen.

Normalmente el moderador comparte su pantalla en la reunión y cada jugador juega desde su celular.

## Quién es moderador

| Dónde se juega                    | Quién modera                                                                         | Cómo entran los jugadores                                                |
| --------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| **Netlify** (recomendado)         | Quien abre el link con la clave: `https://<sitio>/?moderador=<MOD_KEY>`              | Con el link normal `https://<sitio>`, sin cuenta. Pueden escanear el QR. |
| **claude.ai** (artifact)          | El dueño del artifact                                                                | Con el link del artifact compartido. Necesitan cuenta de Claude.         |
| **Archivo suelto** (sin internet) | Quien lo abre: queda en **modo pantalla única** y se juega todo en una sola pantalla | No hay sala en vivo: el moderador elige y responde por cada jugador.     |

- La clave del link se configura en `MOD_KEY` al hacer el build (ver [README](../README.md#publicar)).
  El código publicado solo guarda su SHA-256, así que no se puede leer la clave mirando el código de la página.
- Con una clave equivocada (o sin clave) la página abre como jugador.
- **Solo una pantalla de moderador a la vez.** Si dos personas abren el link de moderador en la misma sala,
  cada una manda su propio estado y los jugadores ven saltos. Si hay que cambiar de moderador, la primera persona
  cierra su pestaña antes.

### Salas

`?sala=<nombre>` separa partidas: el moderador y los jugadores tienen que usar la misma. Por defecto es `principal`.
Sirve para probar sin molestar la sala real: `?moderador=<clave>&sala=prueba` y `?sala=prueba`.

## Antes de empezar

1. Abre el link de moderador en la compu desde la que vas a compartir pantalla. Arriba tiene que decir
   **"Moderador · Sala en vivo"**. Si dice "Sin conexión a la sala", revisa [Problemas comunes](#problemas-comunes).
2. Comparte la pantalla. En la sala de espera aparece un **QR** y el link para entrar (botón **Copiar link**).
3. Cada persona entra con su nombre, elige avatar y color, y aparece en la lista. Mientras esperan pueden
   cambiar su avatar con **Cambiar avatar**. Si alguien no puede entrar desde su celular,
   agrégalo a mano o toca **Cargar los asistentes** (la lista sale del contenido del equipo, ver [README](../README.md#contenido-del-equipo)).
   Si después entra con el mismo nombre, **toma ese lugar** en vez de duplicarse.
4. **Armar 2 equipos al azar** (puedes volver a mezclar o pasar a alguien de equipo con ⇄) y **Comenzar juego**.

## Durante el juego

La consola cambia según la fase:

| Fase                     | Qué hay en la consola                                                                                                                                      |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tablero**              | **Saltar turno** (si a quien le toca no está). También puedes tocar la casilla por el jugador si la dice en voz alta.                                      |
| **Pregunta de opciones** | La respuesta correcta aparece como `•` hasta que tocas **👁 Ver respuesta**. **Marcar sin respuesta** cierra la pregunta como incorrecta.                   |
| **Pregunta abierta 🎤**  | La respuesta aparece como `••••••`. Escuchas la respuesta y marcas **✓ Correcta** o **✗ Incorrecta**. El reloj es solo una guía: no la cierra, decides tú. |
| **Resultado**            | **Siguiente turno →**. Al terminar el tablero: **⚡ Ronda relámpago** (preguntas del equipo que sobraron) o **Ver resultado final**.                       |
| **Final**                | Ganador, destacados (jugador estrella y respuesta más rápida), ranking por jugador y **Nueva partida con los mismos jugadores**.                           |

En todas las fases (menos la sala de espera) también están:

- **Jugadores**: cada uno con su equipo. ⇄ lo pasa al otro equipo, × lo saca (ya no le tocan turnos).
  Un punto rojo indica que esa persona no está conectada. Quien entró tarde tiene la marca **· nuevo**.
- **Ajustar puntos**: ±10 a cada equipo, para corregir un error.
- **Terminar juego** y **Volver a la sala**: piden un segundo toque para confirmar, así no se pierde la partida por
  un clic accidental.

La respuesta se vuelve a esconder sola en cada pregunta nueva, para que no quede a la vista si compartes pantalla.

### Atajos de teclado

| Tecla             | Acción                             |
| ----------------- | ---------------------------------- |
| `1`–`4` o `A`–`D` | Responder la opción por el jugador |
| `C`               | Correcta (preguntas abiertas 🎤)   |
| `X`               | Incorrecta / sin respuesta         |
| `V`               | Ver u ocultar la respuesta         |
| `Enter`           | Siguiente turno                    |
| `S`               | Saltar turno                       |
| `F`               | Pantalla completa                  |

Los jugadores también pueden responder con `1`–`4` o `A`–`D` cuando es su turno.

## Reglas que el moderador hace cumplir

- Solo responde **quien tiene el turno**: las acciones de otros jugadores se ignoran.
- **8 segundos** para responder (`SECONDS`), con 1,2 s de margen por latencia (`GRACE_MS`). Cada jugador ve su
  reloj desde que le llega la pregunta, así la conexión lenta no le quita tiempo.
- **Bono por rapidez** solo en opción múltiple: hasta +10 (`SPEED_MAX`), baja a 0 al final del tiempo.
- **Nadie responde sobre sí mismo**: en "Datos del Equipo" y en la ronda relámpago, a quien tiene el turno nunca le
  toca una pregunta sobre él. Reconoce apodos (los define el contenido del equipo), por ejemplo «Fercho» para Fer.
- **No se repiten preguntas**: ni en la misma partida, ni entre partidas mientras no toques **Reiniciar banco**.

## Gente que entra tarde, se va o se reconecta

- **Entra con el juego empezado**: se suma sola al equipo con menos gente. En su pantalla ve a qué equipo
  entró y que su turno llega en la próxima vuelta. Al moderador le aparece un aviso.
- **Recarga la página o se le cae la conexión**: vuelve a su mismo lugar (su identidad se guarda en su navegador).
- **Entra desde otro dispositivo con el mismo nombre**: toma el lugar de su versión desconectada.
- **Se fue**: sácalo con × para que no le toquen más turnos. Si fue un error y sigue en la sala, aparece en
  **En la sala sin equipo** y lo devuelves con un toque.
- **El moderador recarga su página**: la partida se recupera tal como iba (se guarda en su navegador, por sala).
  Si estaba en una pregunta, el reloj vuelve a empezar.

## Problemas comunes

| Qué pasa                                                             | Qué hacer                                                                                                                                              |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| "Sin conexión a la sala" o los jugadores ven "No pudimos conectarte" | En Netlify: el proyecto de Supabase se pausa tras una semana sin uso. Entra a supabase.com → el proyecto → **Restore**, espera unos minutos y recarga. |
| No aparece la consola                                                | El link no tiene la clave correcta. Revisa que diga `?moderador=<clave>` completo.                                                                     |
| Un jugador ve "Todavía no llega el moderador"                        | El moderador no ha abierto su link, o está en otra sala (`?sala=`).                                                                                    |
| Un jugador ve "Se perdió la conexión con el moderador"               | Se reconecta solo cuando vuelve la red. Si no, que recargue: vuelve a su lugar.                                                                        |
| Los jugadores ven el juego "saltar"                                  | Hay dos pantallas de moderador abiertas en la misma sala. Deja solo una.                                                                               |
| Alguien quedó con turno y no está                                    | **Saltar turno** (`S`), o sácalo con ×.                                                                                                                |

## Límites conocidos

- La clave del moderador se verifica en el navegador. Es suficiente para una dinámica interna, pero no es un
  login: quien tenga el link de moderador puede moderar.
- Los mensajes de los jugadores no están firmados: alguien con conocimientos técnicos podría hacerse pasar por
  otro jugador desde la consola del navegador. Para un juego entre compañeros no vale la pena complicarlo más.
- El estado guardado del moderador vive en su navegador: si cambia de computadora, la partida empieza de cero.
