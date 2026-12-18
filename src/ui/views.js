// Plantillas HTML de cada pantalla. Son funciones puras: reciben el contexto y devuelven texto.
// Todo texto que viene de jugadores (nombres) pasa por `esc`.
import { POINTS, SECONDS, SPEED_MAX, STALE_HOST_MS, TEAM_NAMES } from "../config.js";
import { aboutLabel, questionView } from "../core/bank.js";
import { boardDone, currentPlayer, findPlayer, playerName, rapidLeft, teamOf, teamsReady } from "../core/game.js";
import { AVATARS, PLAYER_COLORS, lookOf } from "../core/look.js";
import { esc } from "../core/text.js";
import { CATS, PLAYERS } from "../data/questions.js";
import { qrSvg } from "./qr.js";

/**
 * @typedef {object} ViewContext
 * @property {import("../core/game.js").GameState} S
 * @property {import("../platform/storage.js").Identity} me
 * @property {Record<string, { name: string, online: boolean, spectator: boolean, avatar?: string, color?: string }>} roster
 * @property {object} bank
 * @property {boolean} isHost
 * @property {boolean} localMode
 * @property {boolean} ready
 * @property {boolean} roomFailed
 * @property {boolean} hasRoom
 * @property {string|null} joinUrl
 * @property {boolean} showAnswer
 * @property {boolean} editing       El jugador está cambiando su avatar desde la sala de espera.
 * @property {boolean} mine          ¿Le toca a esta pantalla? (jugador de turno)
 * @property {number} secondsLeft
 * @property {number} now            performance.now()
 * @property {number} lastStateAt
 * @property {number} joinedAt
 */

export const LETTERS = "ABCD";
const teamVar = (t) => (t === "B" ? "var(--team-b)" : "var(--team-a)");
const teamName = (t) => `<b style="color:${teamVar(t)}">${TEAM_NAMES[t]}</b>`;
const current = (ctx) => questionView(ctx.bank, CATS, ctx.S.cur.key, ctx.S.cur.qid);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Avatar redondo con el color del jugador. Es decorativo: el nombre siempre va al lado. */
export function ava(player, size = "sm") {
  const { avatar, color } = lookOf(player);
  return `<span class="ava ${size}" style="--pc:${color.hex}" aria-hidden="true">${avatar.emoji}</span>`;
}
const avaOf = (S, id, size) => ava(findPlayer(S, id) || { id }, size);

// ───────── Barra superior y marcador ─────────

export function connView(ctx) {
  if (!ctx.ready) return `<span class="dot"></span><span>Conectando…</span>`;
  if (ctx.localMode) return `<span class="dot"></span><span>Modo pantalla única</span>`;
  if (!ctx.hasRoom) return `<span class="dot bad"></span><span>Sin conexión a la sala</span>`;
  const n = Object.values(ctx.roster).filter((r) => r.online && !r.spectator).length;
  return `<span class="dot live"></span><span>${ctx.isHost ? "Moderador · " : ""}Sala en vivo · ${plural(n, "jugador conectado", "jugadores conectados")}</span>`;
}

export function scoreView(ctx) {
  const { S } = ctx;
  const cp = S.phase === "lobby" ? {} : currentPlayer(S);
  return ["A", "B"]
    .map((t) => {
      const on = cp.team === t && S.phase !== "end";
      const chips = S.teams[t]
        .map((id) => {
          const now = cp.pid === id && S.phase !== "end";
          const you = id === ctx.me.pid && !ctx.isHost ? " (tú)" : "";
          return `<span class="chip ${now ? "now" : ""}">${avaOf(S, id, "xs")}${esc(playerName(S, id))}${you}</span>`;
        })
        .join("");
      return `<div class="team ${on ? "on" : ""}" style="--tc:${teamVar(t)}">
        <div class="team-head"><span class="team-name">${TEAM_NAMES[t]}</span><span class="team-pts" id="pts-${t}">${S.scores[t]}</span></div>
        <div class="chips">${chips}</div>
      </div>`;
    })
    .join("");
}

// ───────── Avisos ─────────

/** Avisos para jugadores: entró tarde, el moderador no aparece o se perdió la conexión. */
export function noticesView(ctx) {
  const { S, me } = ctx;
  if (ctx.isHost || !me.name) return "";
  const out = [];
  if (ctx.hasRoom && ctx.lastStateAt === 0 && ctx.joinedAt && ctx.now - ctx.joinedAt > 6000) {
    out.push(
      `<div class="notice warn" role="status">Todavía no llega el moderador. Cuando abra la sala, el juego aparece aquí solo.</div>`,
    );
  } else if (ctx.hasRoom && ctx.lastStateAt && ctx.now - ctx.lastStateAt > STALE_HOST_MS) {
    out.push(`<div class="notice warn" role="status">Se perdió la conexión con el moderador. Reconectando…</div>`);
  }
  if (!me.spectator && S.phase !== "lobby" && S.phase !== "end") {
    const t = teamOf(S, me.pid);
    if (!t) out.push(`<div class="notice">El juego ya empezó. Te estamos sumando a un equipo…</div>`);
    else if (S.late.includes(me.pid))
      out.push(
        `<div class="notice">Entraste con el juego empezado: juegas con ${teamName(t)}. Tu turno llega en la próxima vuelta de tu equipo.</div>`,
      );
  }
  return out.join("");
}

// ───────── Entrar a la sala ─────────

export function joinView(ctx) {
  const { me } = ctx;
  const editing = ctx.editing && !!me.name;
  const { avatar, color } = lookOf({ id: me.pid, avatar: me.avatar, color: me.color });
  const avatars = AVATARS.map(
    (a) =>
      `<label class="pick" title="${a.label}"><input type="radio" name="avatar" value="${a.id}" aria-label="${a.label}" ${
        a.id === avatar.id ? "checked" : ""
      }><span class="ava">${a.emoji}</span></label>`,
  ).join("");
  const colors = PLAYER_COLORS.map(
    (c) =>
      `<label class="pick" title="${c.label}"><input type="radio" name="color" value="${c.id}" aria-label="${c.label}" ${
        c.id === color.id ? "checked" : ""
      }><span class="color-dot" style="--c:${c.hex}"></span></label>`,
  ).join("");
  return `<div class="join">
    <span class="eyebrow">${editing ? "Tu perfil" : "Equipo de desarrollo"}</span>
    <h1>${editing ? "Cambia tu avatar" : "Arma tu jugador"}</h1>
    <p class="muted">${
      editing
        ? "Así te verán en el marcador y en los turnos."
        : "Escribe tu nombre, elige un avatar y tu color. El moderador arma los equipos y arranca el juego."
    }</p>
    <form id="joinForm" class="profile" style="--pc:${color.hex}" novalidate>
      <div class="profile-preview" aria-hidden="true">
        <span class="ava xl" id="previewAva">${avatar.emoji}</span>
        <span class="preview-name ${me.name ? "" : "empty"}" id="previewName">${me.name ? esc(me.name) : "Tu nombre"}</span>
      </div>
      <label class="field" for="nameInput">Tu nombre</label>
      <input type="text" id="nameInput" name="playerName" maxlength="24" placeholder="Como te dice el equipo" value="${
        editing ? esc(me.name) : ""
      }" autocomplete="off" enterkeyhint="go">
      <fieldset class="picker"><legend>Elige tu avatar</legend><div class="avatar-grid">${avatars}</div></fieldset>
      <fieldset class="picker"><legend>Tu color</legend><div class="color-grid">${colors}</div></fieldset>
      <p class="field-error" id="joinError" role="alert" hidden>Escribe tu nombre para entrar.</p>
      <div class="row">
        <button class="btn primary" type="submit">${editing ? "Guardar" : "Entrar"}</button>
        ${editing ? `<button class="btn" type="button" id="cancelEdit">Cancelar</button>` : ""}
      </div>
    </form>
    ${editing ? "" : `<button class="btn sm" id="spectate" type="button" style="justify-self:start">Solo quiero mirar</button>`}
    ${
      ctx.roomFailed
        ? `<div class="notice warn" role="alert">No pudimos conectarte a la sala en vivo. Revisa tu conexión y recarga la página, o sigue el juego en la pantalla compartida.</div>`
        : ""
    }
  </div>`;
}

// ───────── Sala de espera ─────────

export function rulesView() {
  return `<div class="rules">
    <span class="eyebrow">Cómo se juega</span>
    <ol>
      <li>Se arman 2 equipos al azar: ${teamName("A")} y ${teamName("B")}. Los turnos se alternan entre equipos.</li>
      <li>Cuando sale tu nombre, eliges una categoría y un puntaje: 10, 20, 30 o 40 (más puntos, más difícil). Cada casilla se usa una sola vez.</li>
      <li>Tienes <b>${SECONDS} segundos</b> para responder. Solo responde quien tiene el turno; el resto de su equipo no puede soplar.</li>
      <li>Bono por rapidez: si aciertas, ganas hasta <b>+${SPEED_MAX} puntos extra</b> según qué tan rápido respondas.</li>
      <li>Las preguntas con 🎤 se responden en voz alta y el moderador decide si vale.</li>
      <li>Al final del tablero viene la ⚡ ronda relámpago sobre el equipo. Gana el equipo con más puntos.</li>
    </ol>
  </div>`;
}

function inviteView(ctx) {
  if (!ctx.isHost || !ctx.joinUrl) return "";
  return `<div class="invite">
    <div class="qr">${qrSvg(ctx.joinUrl)}</div>
    <div class="invite-text">
      <span class="eyebrow">Para entrar</span>
      <p>Escanea el código o abre <b class="mono">${esc(ctx.joinUrl.replace(/^https?:\/\//, ""))}</b></p>
      <button class="btn sm" id="copyLink" type="button">Copiar link</button>
    </div>
  </div>`;
}

export function lobbyView(ctx) {
  const { S } = ctx;
  const ready = S.teams.A.length > 0;
  const people = ctx.isHost
    ? S.players
    : Object.entries(ctx.roster)
        .filter(([, r]) => !r.spectator)
        .map(([id, r]) => ({ id, name: r.name, avatar: r.avatar, color: r.color }));
  const title = ready
    ? "Equipos listos"
    : ctx.isHost
      ? "Esperando jugadores"
      : ctx.me.spectator
        ? "Estás mirando"
        : "¡Ya estás dentro!";
  const hint = ctx.isHost
    ? ctx.localMode
      ? "Agrega a los jugadores abajo, arma los equipos y comienza."
      : "Comparte el link. Cada persona entra con su nombre desde su celular y aparece aquí."
    : ctx.me.spectator
      ? "El juego empieza cuando el moderador lo indique."
      : "El juego empieza cuando el moderador arme los equipos.";
  const roster = `<div class="roster">${
    people
      .map(
        (p) =>
          `<div class="person">${ava(p)}<span class="name">${esc(p.name)}</span>${
            ctx.isHost ? `<button data-remove="${esc(p.id)}" aria-label="Quitar a ${esc(p.name)}">×</button>` : ""
          }</div>`,
      )
      .join("") || `<span class="muted">Nadie todavía.</span>`
  }</div>`;
  const teams = `<div class="score">${["A", "B"]
    .map(
      (t) =>
        `<div class="team" style="--tc:${teamVar(t)}"><span class="team-name">${TEAM_NAMES[t]}</span><div class="chips">${S.teams[
          t
        ]
          .map(
            (id) =>
              `<span class="chip">${avaOf(S, id, "xs")}${esc(playerName(S, id))}${
                ctx.isHost
                  ? ` <button class="chip-btn" data-swap="${esc(id)}" aria-label="Pasar a ${esc(playerName(S, id))} al otro equipo">⇄</button>`
                  : ""
              }</span>`,
          )
          .join("")}</div></div>`,
    )
    .join("")}</div>`;
  const meCard =
    !ctx.isHost && !ctx.me.spectator
      ? `<div class="me-card">${ava({ id: ctx.me.pid, avatar: ctx.me.avatar, color: ctx.me.color }, "lg")}
          <div class="me-text"><b>${esc(ctx.me.name)}</b><small class="muted">Así te ven los demás</small></div>
          <button class="btn sm" id="editProfile" type="button">Cambiar avatar</button></div>`
      : "";
  return `<div class="turn-who"><span class="eyebrow">Sala de espera</span><h1>${title}</h1></div>
    ${meCard}
    <p class="muted">${hint}</p>
    ${inviteView(ctx)}
    ${rulesView()}
    ${ready ? teams : roster}`;
}

// ───────── Tablero ─────────

export function turnView(ctx, label) {
  const cp = currentPlayer(ctx.S);
  return `<div class="turn" style="--tc:${teamVar(cp.team)}">
    <div class="turn-id">${avaOf(ctx.S, cp.pid, "lg")}<div class="turn-who"><span class="eyebrow">${label} · ${TEAM_NAMES[cp.team]}</span><span class="turn-name">${esc(playerName(ctx.S, cp.pid))}</span></div></div>
    ${ctx.mine ? `<span class="yours">¡Te toca a ti!</span>` : ""}
  </div>`;
}

export function boardView(ctx, pickable) {
  const { S } = ctx;
  let html = `<div class="board ${pickable ? "pickable" : ""}" style="--cols:${CATS.length}" role="grid" aria-label="Tablero">`;
  // En celulares no cabe el nombre completo: se ve el ícono y el nombre corto (el lector de pantalla lee el completo).
  html += CATS.map(
    (c, i) =>
      `<div class="cat" style="--i:${i}" role="columnheader" aria-label="${esc(c.name)}"><span class="cat-icon" aria-hidden="true">${
        c.icon || ""
      }</span><span class="cat-full" aria-hidden="true">${esc(c.name)}</span><span class="cat-short" aria-hidden="true">${esc(
        c.short || c.name,
      )}</span></div>`,
  ).join("");
  let n = CATS.length;
  for (const p of POINTS) {
    for (const c of CATS) {
      const key = `${c.id}-${p}`;
      const used = S.used[key];
      const cls = used ? `used ${used.ok ? `ok-${used.team.toLowerCase()}` : ""}` : "";
      const label = used
        ? `${c.name} por ${p}: ${used.ok ? `ganó ${TEAM_NAMES[used.team]}` : "nadie acertó"}`
        : `${c.name} por ${p} puntos`;
      html += `<button class="cell ${cls}" style="--i:${n++}" data-pick="${key}" ${used || !pickable ? "disabled" : ""} aria-label="${esc(label)}">${
        used ? (used.ok ? `+${p}` : "✗") : p
      }</button>`;
    }
  }
  return `${html}</div>`;
}

export function boardScreen(ctx) {
  const waiting = `Esperando a que ${esc(playerName(ctx.S, currentPlayer(ctx.S).pid))} elija categoría y puntaje.`;
  const hint = ctx.mine ? `Elige una categoría y un puntaje. Tendrás ${SECONDS} segundos para responder.` : waiting;
  return `${noticesView(ctx)}${turnView(ctx, `Turno ${ctx.S.turn + 1}`)}
    <p class="muted" style="margin:0">${hint}</p>
    ${boardView(ctx, ctx.isHost || ctx.mine)}`;
}

// ───────── Pregunta ─────────

export function questionScreen(ctx) {
  const { S } = ctx;
  const c = S.cur;
  const q = current(ctx);
  const reveal = S.phase === "reveal";
  const live = !reveal && !q.oral && c.choice === null && (ctx.isHost || (ctx.mine && ctx.secondsLeft > 0));
  let body;
  if (q.oral) {
    body = `<div class="oral">${
      reveal
        ? `Respuesta: <b>${esc(q.ans)}</b>`
        : `🎤 Respuesta abierta: ${esc(playerName(S, c.pid))} la dice en voz alta.`
    }</div>`;
  } else {
    body = `<div class="opts ${live ? "live" : ""}">${q.opts
      .map((o, i) => {
        let cls = "";
        if (reveal && i === q.a) cls = "right";
        else if (reveal && i === c.choice) cls = "wrong";
        else if (c.choice === i) cls = "picked";
        return `<button class="opt ${cls}" style="--i:${i}" data-answer="${i}" ${live ? "" : "disabled"} aria-keyshortcuts="${i + 1}"><b>${LETTERS[i]}</b><span>${esc(o)}</span></button>`;
      })
      .join("")}</div>`;
  }
  let result = "";
  if (reveal) {
    const who = esc(playerName(S, c.pid));
    const gained = q.pts + (c.bonus || 0);
    result = c.ok
      ? `<div class="result ok" role="status">¡Correcto! +${gained} para ${TEAM_NAMES[c.team]}<small>${who} sumó ${q.pts} puntos${
          c.bonus ? ` + ${c.bonus} de bono por rapidez ⚡` : ""
        }.</small></div>`
      : `<div class="result bad" role="status">${c.reason === "timeout" ? "Se acabó el tiempo" : "Incorrecto"}<small>${
          q.oral ? "" : `La respuesta era ${LETTERS[q.a]}: ${esc(q.opts[q.a])}. `
        }${TEAM_NAMES[c.team]} no suma esta vez.</small></div>`;
  }
  const about = q.about ? `<span class="tag">Sobre ${esc(aboutLabel(q.about))}</span>` : "";
  const timer = reveal
    ? ""
    : `<div class="timer" id="timer" style="--tc:${teamVar(c.team)}" role="timer" aria-label="Segundos restantes"><div id="timerNum">${SECONDS}</div></div>`;
  return `${noticesView(ctx)}${turnView(ctx, reveal ? "Respondió" : "Responde")}
    <div class="q-meta"><span class="tag">${esc(q.cat.name)}</span><span class="tag pts">${q.pts} pts</span>${about}</div>
    <div class="q-row">
      <div class="q-main"><div class="q-text" id="qText">${esc(q.q)}</div>${body}</div>
      ${timer}
    </div>${result}`;
}

// ───────── Final ─────────

/** Ranking de jugadores con sus aciertos y puntos. */
export function playerRanking(S) {
  return S.players
    .filter((p) => teamOf(S, p.id))
    .map((p) => ({ ...p, team: teamOf(S, p.id), ...(S.stats[p.id] || { pts: 0, ok: 0, n: 0, best: null }) }))
    .sort((a, b) => b.pts - a.pts || b.ok - a.ok || a.name.localeCompare(b.name));
}

export function endScreen(ctx) {
  const { S } = ctx;
  const { A, B } = S.scores;
  const win = A === B ? null : A > B ? "A" : "B";
  const ranking = playerRanking(S);
  const mvp = ranking.find((p) => p.pts > 0);
  const fastest = ranking.filter((p) => p.best !== null).sort((a, b) => a.best - b.best)[0];
  const highlights = [
    mvp &&
      `<div class="award"><span>🏆 Jugador estrella</span><b>${ava(mvp)}${esc(mvp.name)}</b><small>${mvp.pts} puntos</small></div>`,
    fastest &&
      `<div class="award"><span>⚡ Respuesta más rápida</span><b>${ava(fastest)}${esc(fastest.name)}</b><small>${(fastest.best / 1000).toFixed(1)} s</small></div>`,
  ]
    .filter(Boolean)
    .join("");
  const rows = ranking
    .map(
      (p, i) =>
        `<tr><td class="mono">${i + 1}</td><td><span class="who"><span class="swatch" style="background:${teamVar(p.team)}"></span>${ava(p, "xs")}${esc(p.name)}</span></td><td class="mono">${p.ok}/${p.n}</td><td class="mono">${p.pts}</td></tr>`,
    )
    .join("");
  return `<div class="turn-who" style="--tc:${win ? teamVar(win) : "var(--fg)"}">
      <span class="eyebrow">Fin del juego</span>
      <span class="winner">${win ? `¡Ganan ${TEAM_NAMES[win]}!` : "¡Empate!"}</span>
      <p class="muted">${TEAM_NAMES.A} ${A} · ${TEAM_NAMES.B} ${B}</p>
    </div>
    ${highlights ? `<div class="awards">${highlights}</div>` : ""}
    ${
      rows
        ? `<table class="ranking"><caption class="sr">Puntos por jugador</caption><thead><tr><th>#</th><th>Jugador</th><th>Aciertos</th><th>Puntos</th></tr></thead><tbody>${rows}</tbody></table>`
        : ""
    }
    ${boardView(ctx, false)}`;
}

// ───────── Consola del moderador ─────────

function playersRow(ctx) {
  const { S } = ctx;
  const online = (id) => ctx.localMode || (ctx.roster[id] && ctx.roster[id].online);
  const chips = ["A", "B"]
    .flatMap((t) =>
      S.teams[t].map((id) => {
        const name = esc(playerName(S, id));
        const status = online(id) ? "" : `<span class="off" title="No está conectado">●</span> `;
        const late = S.late.includes(id) ? " · nuevo" : "";
        return `<span class="chip" style="box-shadow:inset 0 0 0 1.5px ${teamVar(t)}">${status}${avaOf(S, id, "xs")}${name}${late}
          <button class="chip-btn" data-swap="${esc(id)}" aria-label="Pasar a ${name} al otro equipo">⇄</button><button class="chip-btn" data-remove="${esc(id)}" aria-label="Quitar a ${name}">×</button></span>`;
      }),
    )
    .join("");
  const outside = Object.entries(ctx.roster).filter(
    ([id, r]) => r.online && !r.spectator && !S.players.some((p) => p.id === id),
  );
  return `<div class="row"><span class="muted">Jugadores:</span>${chips}</div>${
    outside.length
      ? `<div class="row"><span class="muted">En la sala sin equipo:</span>${outside
          .map(
            ([id, r]) =>
              `<button class="btn sm" data-readd="${esc(id)}">+ ${ava({ id, ...r }, "xs")}${esc(r.name)}</button>`,
          )
          .join("")}</div>`
      : ""
  }`;
}

const kbd = (k) => `<kbd>${k}</kbd>`;

export function shortcutsView() {
  return `<details class="shortcuts"><summary>Atajos de teclado</summary>
    <ul>
      <li>${kbd("1")}–${kbd("4")} o ${kbd("A")}–${kbd("D")}: responder por el jugador</li>
      <li>${kbd("C")} correcta (preguntas 🎤) · ${kbd("X")} incorrecta o sin respuesta</li>
      <li>${kbd("V")} ver u ocultar la respuesta</li>
      <li>${kbd("Enter")} siguiente turno · ${kbd("S")} saltar turno</li>
      <li>${kbd("F")} pantalla completa</li>
    </ul></details>`;
}

export function consoleView(ctx) {
  const { S } = ctx;
  let html = `<span class="eyebrow">Consola del moderador</span>`;
  if (S.phase === "lobby") {
    html += `<form class="row" id="addForm">
        <label class="sr" for="addInput">Nombre del jugador</label>
        <input type="text" id="addInput" maxlength="24" placeholder="Agregar jugador a mano" style="flex:1 1 200px">
        <button class="btn" type="submit">Agregar</button>
        ${PLAYERS.length ? `<button class="btn" type="button" id="loadDefault">Cargar los ${PLAYERS.length} asistentes</button>` : ""}
      </form>
      <div class="row">
        <button class="btn" id="makeTeams" ${S.players.length < 2 ? "disabled" : ""}>${S.teams.A.length ? "Volver a mezclar" : "Armar 2 equipos al azar"}</button>
        <button class="btn primary" id="start" ${teamsReady(S) ? "" : "disabled"}>Comenzar juego</button>
      </div>
      <div class="row"><span class="muted">Banco de preguntas: ${S.seen.length} de ${Object.keys(ctx.bank).length} ya salieron en partidas anteriores.</span>${
        S.seen.length ? `<button class="btn sm" id="resetBank">Reiniciar banco</button>` : ""
      }</div>`;
  } else if (S.phase === "board") {
    html += `<div class="row"><span class="muted">Si el jugador elige en voz alta, puedes tocar la casilla por él.</span><button class="btn sm" id="skip">Saltar turno</button></div>`;
  } else if (S.phase === "question") {
    const q = current(ctx);
    const peek = `<button class="btn sm" id="toggleAns" aria-pressed="${ctx.showAnswer}">${ctx.showAnswer ? "Ocultar respuesta" : "👁 Ver respuesta"}</button>`;
    html += q.oral
      ? `<div class="row"><span class="muted">Respuesta: <b class="secret">${ctx.showAnswer ? esc(q.ans) : "••••••"}</b></span>${peek}
          <button class="btn ok" data-judge="1">✓ Correcta</button><button class="btn bad" data-judge="0">✗ Incorrecta</button></div>`
      : `<div class="row"><span class="muted">Si responde en voz alta, toca la opción por él. Correcta: <b class="secret">${
          ctx.showAnswer ? LETTERS[q.a] : "•"
        }</b></span>${peek}<button class="btn bad sm" data-judge="0">Marcar sin respuesta</button></div>`;
  } else if (S.phase === "reveal") {
    const left = rapidLeft(S, ctx.bank);
    if (S.mode === "rapid")
      html += `<div class="row"><button class="btn primary" id="next">${left ? `Siguiente ⚡ (quedan ${left})` : "Ver resultado final"}</button></div>`;
    else if (boardDone(S, CATS))
      html += `<div class="row">${
        left ? `<button class="btn primary" id="rapid">⚡ Ronda relámpago del equipo (${left} preguntas)</button>` : ""
      }<button class="btn ${left ? "" : "primary"}" id="next">Ver resultado final</button></div>`;
    else html += `<div class="row"><button class="btn primary" id="next">Siguiente turno →</button></div>`;
  } else if (S.phase === "end") {
    html += `<div class="row"><button class="btn primary" id="newGame">Nueva partida con los mismos jugadores</button></div>`;
  }
  if (S.phase !== "lobby") {
    html += playersRow(ctx);
    html += `<div class="row"><span class="muted">Ajustar puntos:</span>${["A", "B"]
      .map(
        (t) =>
          `<button class="btn sm" data-adj="${t}:-10">${TEAM_NAMES[t]} −10</button><button class="btn sm" data-adj="${t}:10">+10</button>`,
      )
      .join("")}
      ${S.phase !== "end" ? `<button class="btn sm" id="finish">Terminar juego</button>` : ""}<button class="btn sm" id="reset">Volver a la sala</button></div>`;
  }
  return html + shortcutsView();
}
