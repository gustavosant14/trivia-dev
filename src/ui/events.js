// Clics, formularios y atajos de teclado.
import { app, bank, iAmCurrent, secondsLeft } from "../app.js";
import { questionView } from "../core/bank.js";
import { lookOf } from "../core/look.js";
import { cleanName } from "../core/text.js";
import { CATS, PLAYERS } from "../data/questions.js";
import { host, hostNewGame, hostReadd, joinAs, sendAction } from "../net/sync.js";
import { saveIdentity } from "../platform/storage.js";
import { toast } from "./effects.js";
import { sound } from "./sound.js";

const LETTER_KEYS = { a: 0, b: 1, c: 2, d: 3 };

// Botones peligrosos (terminar, volver a la sala): el primer toque pide confirmación.
const CONFIRM_MS = 3000;
let armed = null;
function confirmTwice(button, label) {
  if (armed === button.id) {
    armed = null;
    return true;
  }
  armed = button.id;
  const original = button.textContent;
  button.textContent = label;
  button.classList.add("armed");
  setTimeout(() => {
    if (armed === button.id) armed = null;
    if (button.isConnected) {
      button.textContent = original;
      button.classList.remove("armed");
    }
  }, CONFIRM_MS);
  return false;
}

function answer(choice) {
  if (app.isHost) return host("answer", choice);
  const { S } = app;
  if (!iAmCurrent() || secondsLeft() <= 0 || S.phase !== "question" || S.cur.choice !== null) return;
  // Se marca al instante en esta pantalla; el moderador confirma con el estado.
  document.querySelectorAll(".opt").forEach((b) => {
    b.disabled = true;
    b.classList.toggle("picked", +b.dataset.answer === choice);
  });
  sendAction({ type: "answer", choice });
}

function toggleFullscreen() {
  if (!document.fullscreenEnabled) return;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen().catch(() => {});
}

async function copyJoinLink() {
  try {
    await navigator.clipboard.writeText(app.joinUrl);
    toast("Link copiado.");
  } catch {
    toast("No se pudo copiar. Selecciona el link y cópialo a mano.");
  }
}

function onSubmit(e) {
  e.preventDefault();
  if (e.target.id === "joinForm") {
    const data = new FormData(e.target);
    const ok = joinAs(String(data.get("playerName") || ""), false, {
      avatar: data.get("avatar"),
      color: data.get("color"),
    });
    if (!ok) {
      document.getElementById("joinError").hidden = false;
      document.getElementById("nameInput").focus();
      return;
    }
    app.editingProfile = false;
    saveIdentity(app.me);
    app.render();
  }
  if (e.target.id === "addForm") {
    const input = document.getElementById("addInput");
    host("addPlayer", input.value);
    input.value = "";
    input.focus();
  }
}

function onClick(e) {
  sound.unlock();
  const b = e.target.closest("button");
  if (!b || b.disabled) return;
  const d = b.dataset;

  // Controles de todos
  if (b.id === "musicToggle") return (sound.setMusic(!sound.musicOn), syncToolbar());
  if (b.id === "sfxToggle") return (sound.setSfx(!sound.sfxOn), syncToolbar());
  if (b.id === "fullscreen") return toggleFullscreen();
  if (b.id === "copyLink") return copyJoinLink();
  if (b.id === "editProfile" || b.id === "cancelEdit") {
    app.editingProfile = b.id === "editProfile";
    return app.render();
  }
  if (b.id === "spectate") {
    joinAs("", true);
    saveIdentity(app.me);
    return app.render();
  }
  if (d.pick) {
    if (app.isHost || iAmCurrent()) sendAction({ type: "pick", key: d.pick });
    return;
  }
  if (d.answer !== undefined) return answer(+d.answer);

  // Solo moderador
  if (!app.isHost) return;
  if (d.remove) return host("removePlayer", d.remove);
  if (d.swap) return host("swap", d.swap);
  if (d.readd) return hostReadd(d.readd);
  if (d.judge !== undefined) return host("judge", d.judge === "1");
  if (d.adj) {
    const [team, delta] = d.adj.split(":");
    return host("adjust", team, +delta);
  }
  switch (b.id) {
    case "loadDefault":
      return host("addDefaultPlayers", PLAYERS);
    case "makeTeams":
      return host("makeTeams");
    case "start":
      return host("start");
    case "skip":
      return host("skipTurn");
    case "next":
      return host("next");
    case "rapid":
      return host("startRapid");
    case "resetBank":
      return host("resetBank");
    case "toggleAns":
      app.showAnswer = !app.showAnswer;
      return app.render();
    case "finish":
      if (confirmTwice(b, "¿Terminar? Toca de nuevo")) host("finish");
      return;
    case "newGame":
      return hostNewGame();
    case "reset":
      if (app.S.phase === "end" || confirmTwice(b, "¿Reiniciar? Toca de nuevo")) hostNewGame();
      return;
  }
}

/**
 * Atajos de teclado.
 * - Opción múltiple: 1–4 o A–D responden (moderador y jugador de turno).
 * - Moderador: C correcta (preguntas 🎤), X incorrecta / sin respuesta, V ver respuesta,
 *   Enter siguiente, S saltar turno. F pantalla completa (todos).
 */
function onKeydown(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = e.target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target.isContentEditable) return;
  const key = e.key.toLowerCase();
  const { S } = app;
  const q = S.phase === "question" && S.cur ? questionView(bank, CATS, S.cur.key, S.cur.qid) : null;

  if (q && !q.oral) {
    const choice = /^[1-4]$/.test(key) ? +key - 1 : LETTER_KEYS[key];
    if (choice !== undefined && choice < q.opts.length) {
      e.preventDefault();
      sound.unlock();
      return answer(choice);
    }
  }
  if (key === "f") return toggleFullscreen();
  if (!app.isHost) return;

  if (q) {
    if (key === "v") return document.getElementById("toggleAns")?.click();
    if (key === "c" && q.oral) return host("judge", true);
    if (key === "x") return host("judge", false);
  }
  if (S.phase === "board" && key === "s") return host("skipTurn");
  if (S.phase === "reveal" && key === "enter") {
    e.preventDefault();
    document.getElementById("next")?.click();
  }
}

/** Vista previa del perfil mientras el jugador escribe su nombre o elige avatar y color. */
function onProfileInput(e) {
  const form = e.target.closest?.("#joinForm");
  if (!form) return;
  const data = new FormData(form);
  const { avatar, color } = lookOf({ avatar: data.get("avatar"), color: data.get("color") });
  const name = cleanName(String(data.get("playerName") || ""));
  form.style.setProperty("--pc", color.hex);
  document.getElementById("previewAva").textContent = avatar.emoji;
  const preview = document.getElementById("previewName");
  preview.textContent = name || "Tu nombre";
  preview.classList.toggle("empty", !name);
  if (name) document.getElementById("joinError").hidden = true;
}

export function syncToolbar() {
  document.getElementById("musicToggle").setAttribute("aria-pressed", String(sound.musicOn));
  document.getElementById("sfxToggle").setAttribute("aria-pressed", String(sound.sfxOn));
  document.getElementById("fullscreen").hidden = !document.fullscreenEnabled;
}

export function bindEvents() {
  document.addEventListener("submit", onSubmit);
  document.addEventListener("click", onClick);
  document.addEventListener("keydown", onKeydown);
  document.addEventListener("input", onProfileInput);
  document.addEventListener("change", onProfileInput);
  const vol = document.getElementById("musicVol");
  vol.value = sound.musicVolume;
  vol.addEventListener("input", (e) => {
    sound.unlock();
    sound.setVolume(+e.target.value);
  });
  syncToolbar();
}
