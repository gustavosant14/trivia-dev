// Parámetros del juego. Cambiar aquí cambia las reglas en todas las pantallas.

/** Segundos para responder una pregunta de opción múltiple. */
export const SECONDS = 8;
/** Margen por latencia de red antes de dar por vencido el tiempo (ms). */
export const GRACE_MS = 1200;
/** Bono máximo por responder bien al instante. Baja linealmente a 0 al final del tiempo. */
export const SPEED_MAX = 10;
/** Puntajes de las filas del tablero. */
export const POINTS = [10, 20, 30, 40];
/** Puntos por pregunta en la ronda relámpago. */
export const RAPID_PTS = 10;
/** Preguntas por ronda relámpago (así el banco del equipo alcanza para unas 3 partidas). */
export const RAPID_MAX = 8;

export const TEAM_NAMES = { A: "Los Hotfix", B: "Los Rollback" };
/** Mismos colores que --team-a / --team-b en styles.css (se usan en el confeti). */
export const TEAM_COLORS = { A: "#2fd3b6", B: "#ffb547" };

/** Largo máximo de un nombre de jugador. */
export const NAME_MAX = 24;

// Red
/** Cada cuánto el moderador reenvía el estado completo, por si algún mensaje se pierde (ms). */
export const HEARTBEAT_MS = 2500;
/** Cada cuánto un jugador reenvía su acción hasta ver que llegó (ms). */
export const ACTION_RETRY_MS = 700;
export const ACTION_MAX_RETRIES = 12;
/** Si un jugador no recibe estado del moderador en este tiempo, muestra "Reconectando…" (ms). */
export const STALE_HOST_MS = 8000;
