// Contexto compartido de la página: la partida, quién soy y cómo estoy conectado.
// Los módulos de red y de interfaz leen y escriben aquí; `app.render` lo asigna main.js.
import { SECONDS } from "./config.js";
import { buildBank } from "./core/bank.js";
import { createEngine, currentPlayer, freshGame } from "./core/game.js";
import { ALIASES, CATS, TEAM_Q } from "./data/questions.js";
import { loadIdentity } from "./platform/storage.js";

export const bank = buildBank(CATS, TEAM_Q);
export const engine = createEngine({ bank, cats: CATS, aliases: ALIASES });

export const app = {
  /** @type {import("./core/game.js").GameState} */
  S: freshGame(),
  /** Este navegador: id estable, nombre, avatar, color y si solo mira. */
  me: loadIdentity(),
  /** Jugadores conectados según la presencia de la sala: pid → { name, online, spectator }. */
  roster: {},
  /** true en la pantalla del moderador (dueño del artifact o link con la clave). */
  isHost: false,
  /** Moderador sin sala en vivo: se juega todo en una pantalla. */
  localMode: false,
  /** Ya terminó de conectarse (con o sin sala). */
  ready: false,
  /** No se pudo abrir la sala en vivo. */
  roomFailed: false,
  room: null,
  db: null,
  /** Link para que los jugadores entren (solo fuera de claude.ai). */
  joinUrl: null,
  /** Jugador: está cambiando su avatar desde la sala de espera. */
  editingProfile: false,
  /** La consola muestra la respuesta correcta solo si el moderador la pide. */
  showAnswer: false,
  /** Jugador: última vez que llegó estado del moderador (performance.now()). */
  lastStateAt: 0,
  /** Jugador: cuándo entró a la sala, para avisar si el moderador no aparece. */
  joinedAt: 0,
  /** Vuelve a dibujar la pantalla. Lo asigna main.js. */
  render: () => {},
  /** Muestra un aviso corto (toast). Lo asigna main.js. */
  notify: (/** @type {string} */ _message) => {},
};

/** ¿Me toca a mí? (solo jugadores; el moderador no tiene turno). */
export const iAmCurrent = () => !app.isHost && !!app.me.name && currentPlayer(app.S).pid === app.me.pid;

// Reloj de la pregunta en cada pantalla. El moderador usa el del motor; cada jugador cuenta desde que
// la pregunta le llegó, así la latencia no le quita tiempo.
const seenAt = {};
export function secondsLeft() {
  const { S } = app;
  if (S.phase !== "question" || !S.cur) return SECONDS;
  const key = `${S.gid}:${S.cur.turn}`;
  if (seenAt[key] === undefined) seenAt[key] = app.isHost ? engine.questionStartedAt : performance.now();
  return Math.max(0, SECONDS - (performance.now() - seenAt[key]) / 1000);
}
