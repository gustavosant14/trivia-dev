// Dibuja la pantalla a partir del estado. Solo reemplaza el HTML de una zona cuando cambia, y las
// animaciones de entrada corren solo cuando cambia de pantalla (no en cada actualización de red).
import { SECONDS, TEAM_COLORS, TEAM_NAMES } from "../config.js";
import { app, bank, iAmCurrent, secondsLeft } from "../app.js";
import { currentPlayer, playerName } from "../core/game.js";
import { questionView } from "../core/bank.js";
import { CATS } from "../data/questions.js";
import { announce, confetti } from "./effects.js";
import { sound } from "./sound.js";
import {
  boardScreen,
  connView,
  consoleView,
  endScreen,
  joinView,
  lobbyView,
  noticesView,
  questionScreen,
  scoreView,
} from "./views.js";

const lastHTML = {};
let lastScreen = null;
let prevScores = null;
let timerRaf = 0;

const $ = (id) => document.getElementById(id);

function setHTML(el, html) {
  if (lastHTML[el.id] === html) return false;
  el.innerHTML = html;
  lastHTML[el.id] = html;
  return true;
}

/** Datos que necesitan las plantillas. */
function viewContext() {
  return {
    S: app.S,
    me: app.me,
    roster: app.roster,
    bank,
    isHost: app.isHost,
    localMode: app.localMode,
    ready: app.ready,
    roomFailed: app.roomFailed,
    hasRoom: !!app.room,
    joinUrl: app.joinUrl,
    showAnswer: app.showAnswer,
    editing: app.editingProfile,
    mine: iAmCurrent(),
    secondsLeft: secondsLeft(),
    now: performance.now(),
    lastStateAt: app.lastStateAt,
    joinedAt: app.joinedAt,
  };
}

function stageHTML(ctx) {
  if (!ctx.isHost && (!ctx.me.name || ctx.editing)) return joinView(ctx);
  switch (ctx.S.phase) {
    case "lobby":
      return noticesView(ctx) + lobbyView(ctx);
    case "board":
      return boardScreen(ctx);
    case "question":
    case "reveal":
      return questionScreen(ctx);
    default:
      return endScreen(ctx);
  }
}

export function render() {
  const { S } = app;
  // Cambiar el avatar solo se puede en la sala de espera: si el juego arranca, se cierra el formulario.
  if (app.editingProfile && S.phase !== "lobby") app.editingProfile = false;
  // Mientras alguien llena el formulario de entrada, los cambios de la partida no lo borran.
  const joining = !app.isHost && (!app.me.name || app.editingProfile);
  const screen = joining ? `join|${app.me.name ? 1 : 0}` : `${S.gid}|${S.phase}|${S.turn}|${app.me.name ? 1 : 0}`;
  const changed = screen !== lastScreen;
  const stage = $("stage");
  if (changed) {
    stage.classList.remove("still");
    lastHTML.stage = null;
    if (S.phase === "question") app.showAnswer = false;
  } else stage.classList.add("still");

  const ctx = viewContext();
  setHTML($("conn"), connView(ctx));
  const score = $("score");
  score.hidden = S.phase === "lobby" && !S.teams.A.length;
  if (!score.hidden) setHTML(score, scoreView(ctx));
  animateScores();
  setHTML(stage, stageHTML(ctx));
  const consoleEl = $("console");
  consoleEl.hidden = !app.isHost;
  if (app.isHost) setHTML(consoleEl, consoleView(ctx));
  if (S.phase === "question") tickTimer();

  if (changed && lastScreen !== null) onScreenChange();
  if (changed) focusStage();
  lastScreen = screen;
  sound.phase = S.phase;
}

/** Sonidos, confeti y anuncio para lectores de pantalla al cambiar de pantalla. */
function onScreenChange() {
  const { S } = app;
  if (S.phase === "board") {
    if (S.turn === 0) sound.play("start");
    announce(`Turno de ${playerName(S, currentPlayer(S).pid)}.`);
  }
  if (S.phase === "question") {
    sound.play("pick");
    const q = questionView(bank, CATS, S.cur.key, S.cur.qid);
    announce(`Pregunta para ${playerName(S, S.cur.pid)}: ${q.q}`);
  }
  if (S.phase === "reveal" && S.cur) {
    if (S.cur.ok) {
      sound.play("ok");
      confetti([TEAM_COLORS[S.cur.team], "#ffffff", "#45de8a"], 120);
      announce(`¡Correcto! Punto para ${TEAM_NAMES[S.cur.team]}.`);
    } else {
      sound.play("bad");
      announce(S.cur.reason === "timeout" ? "Se acabó el tiempo." : "Incorrecto.");
    }
  }
  if (S.phase === "end") {
    sound.play("fanfare");
    const { A, B } = S.scores;
    const colors = A === B ? [TEAM_COLORS.A, TEAM_COLORS.B] : [A > B ? TEAM_COLORS.A : TEAM_COLORS.B, "#ffffff"];
    confetti(colors, 260);
    setTimeout(() => confetti(colors, 180), 700);
    announce(A === B ? "¡Empate!" : `¡Ganan ${TEAM_NAMES[A > B ? "A" : "B"]}!`);
  }
}

/** Al jugador de turno le lleva el foco a lo que tiene que tocar (teclado y lectores de pantalla). */
function focusStage() {
  if (app.isHost || !iAmCurrent()) return;
  const target = document.querySelector(".opts.live .opt, .board.pickable .cell:not(:disabled)");
  if (target && document.activeElement?.tagName !== "INPUT") target.focus({ preventScroll: true });
}

function animateScores() {
  const { S } = app;
  if (prevScores && S.gid === prevScores.gid) {
    for (const t of ["A", "B"]) if (S.scores[t] !== prevScores[t]) countUp(t, prevScores[t], S.scores[t]);
  }
  prevScores = { gid: S.gid, ...S.scores };
}

function countUp(team, from, to) {
  const el = $(`pts-${team}`);
  if (!el) return;
  el.classList.remove("bump");
  void el.offsetWidth; // reinicia la animación
  el.classList.add("bump");
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / 700);
    el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Cuenta regresiva circular. Corre en cada cuadro mientras haya pregunta. */
function tickTimer() {
  cancelAnimationFrame(timerRaf);
  const step = () => {
    const timer = $("timer");
    if (!timer || app.S.phase !== "question") return;
    const left = secondsLeft();
    timer.style.setProperty("--p", (left / SECONDS).toFixed(3));
    timer.classList.toggle("low", left <= 3);
    const sec = Math.ceil(left);
    const num = $("timerNum");
    if (num.textContent !== String(sec)) {
      num.textContent = sec;
      if (sec > 0 && sec < SECONDS) sound.play(sec <= 3 ? "tickHi" : "tick");
      else if (sec === 0) sound.play("buzz");
    }
    if (left <= 0 && iAmCurrent()) document.querySelectorAll(".opt").forEach((b) => (b.disabled = true));
    timerRaf = requestAnimationFrame(step);
  };
  step();
}
