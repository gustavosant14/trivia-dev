// Arnés para las pruebas E2E: una "sala" falsa que conecta varias pantallas reales.
//
// Cada pantalla (moderador o jugador) es un contexto de navegador separado, con su propio
// localStorage, como si fueran dispositivos distintos. Este Hub hace de servidor en vivo:
// guarda la presencia de cada pantalla y reenvía los mensajes a las demás, igual que lo hace
// claude.ai o Supabase. Así se prueba el código real del juego sin depender de internet.
import { expect, test as base } from "@playwright/test";
import { buildBank } from "../../src/core/bank.js";
import { CATS, TEAM_Q } from "../../src/data/questions.js";

const bank = buildBank(CATS, TEAM_Q);

/** Se ejecuta dentro de cada página antes que el juego: arma un `window.claude` falso. */
function installMockPlatform({ id, owner }) {
  const peerHandlers = [];
  const topics = {};
  let peers = [];
  let mine = {};
  const send = (msg) => window.__hubSend(JSON.parse(JSON.stringify(msg)));
  window.__hubRecv = (m) => {
    if (m.type === "peers") {
      peers = m.peers;
      peerHandlers.forEach((h) => h({ peers }));
    }
    if (m.type === "msg") (topics[m.topic] || []).forEach((fn) => fn({ topic: m.topic, data: m.data }));
  };
  const room = {
    async presence(patch) {
      mine = { ...mine, ...patch };
      send({ type: "presence", data: mine });
    },
    onPeers(handler) {
      peerHandlers.push(handler);
      setTimeout(() => handler({ peers }), 0);
      return () => {};
    },
    async emit(topic, data) {
      send({ type: "emit", topic, data });
    },
    on(topic, fn) {
      (topics[topic] = topics[topic] || []).push(fn);
      return () => {};
    },
  };
  const key = (path) => `test-db:${id}:${path}`;
  const db = {
    doc: (path) => ({
      get: async () => {
        const raw = localStorage.getItem(key(path));
        return { exists: !!raw, data: () => JSON.parse(raw) };
      },
      set: async (data) => localStorage.setItem(key(path), JSON.stringify(data)),
      onSnapshot: () => () => {},
    }),
  };
  window.claude = {
    use: async (name) => {
      if (name === "room") return room;
      if (name === "db") return owner ? db : null;
      if (name === "user") return { isOwner: async () => owner };
      return null;
    },
    joinUrl: () => `${location.origin}/artifact/`,
  };
  setTimeout(() => send({ type: "hello" }), 0);
}

export class Hub {
  constructor() {
    this.pages = new Map();
    this.presence = new Map();
  }

  async attach(page, id, owner) {
    await page.exposeBinding("__hubSend", (_source, msg) => this.#handle(id, msg));
    await page.addInitScript(installMockPlatform, { id, owner });
    this.pages.set(id, page);
  }

  #handle(from, msg) {
    if (msg.type === "presence") {
      this.presence.set(from, msg.data);
      this.#broadcastPeers();
    } else if (msg.type === "hello") {
      this.#broadcastPeers();
    } else if (msg.type === "emit") {
      for (const [id, page] of this.pages)
        if (id !== from) deliver(page, { type: "msg", topic: msg.topic, data: msg.data });
    }
  }

  #broadcastPeers() {
    for (const [id, page] of this.pages) {
      const peers = [...this.presence].map(([peer, presence]) => ({ peer, isMe: peer === id, presence }));
      deliver(page, { type: "peers", peers });
    }
  }

  /** Simula que una pantalla se desconecta. */
  disconnect(id) {
    this.pages.delete(id);
    this.presence.delete(id);
    this.#broadcastPeers();
  }
}

const deliver = (page, msg) =>
  page
    .evaluate((m) => window.__hubRecv && window.__hubRecv(m), msg)
    .catch(() => {
      // La página se está cerrando o recargando: el latido del moderador reenvía el estado.
    });

/**
 * Fixture `room`: abre pantallas de moderador y jugadores conectadas al mismo Hub.
 * Falla la prueba si alguna página tira un error de JavaScript.
 */
export const test = base.extend({
  room: async ({ browser }, use) => {
    const hub = new Hub();
    const contexts = [];
    const errors = [];
    let n = 0;
    const open = async (owner, contextOptions = {}) => {
      const context = await browser.newContext(contextOptions);
      contexts.push(context);
      const page = await context.newPage();
      page.on("pageerror", (err) => errors.push(err.message));
      const id = `screen${n++}`;
      await hub.attach(page, id, owner);
      await page.goto("/artifact/");
      return Object.assign(page, { hubId: id });
    };
    const room = {
      hub,
      async host(contextOptions) {
        const page = await open(true, contextOptions);
        await expect(page.locator("#conn")).toContainText("Moderador");
        return page;
      },
      /** Pantalla de un jugador sin entrar todavía (para probar el formulario). */
      async visitor(contextOptions) {
        return open(false, contextOptions);
      },
      /**
       * Entra como jugador. `avatar` y `color` son los nombres que se ven en el formulario
       * ("Robot", "Lavanda"); si no se dan, queda lo que viene marcado al azar.
       */
      async player(name, { avatar, color, ...contextOptions } = {}) {
        const page = await open(false, contextOptions);
        await page.getByLabel("Tu nombre").fill(name);
        if (avatar) await page.getByLabel(avatar, { exact: true }).check();
        if (color) await page.getByLabel(color, { exact: true }).check();
        await page.getByRole("button", { name: "Entrar" }).click();
        await expect(page.locator("#joinForm")).toHaveCount(0);
        return page;
      },
    };
    await use(room);
    await Promise.all(contexts.map((c) => c.close()));
    expect(errors, "errores de JavaScript en las páginas").toEqual([]);
  },
});

export { expect };

/** Respuesta correcta de la pregunta que se ve en pantalla (busca el texto en el banco). */
export async function correctOption(page) {
  const text = await page.locator("#qText").textContent();
  const q = Object.values(bank).find((b) => b.q === text);
  if (!q) throw new Error(`No encontré la pregunta: ${text}`);
  return q.oral ? null : q.opts[q.a];
}

export async function wrongOption(page) {
  const text = await page.locator("#qText").textContent();
  const q = Object.values(bank).find((b) => b.q === text);
  return q.opts[(q.a + 1) % q.opts.length];
}

/** Datos de la pregunta en pantalla. */
export async function shownQuestion(page) {
  const text = await page.locator("#qText").textContent();
  return Object.values(bank).find((b) => b.q === text);
}

/** El moderador arma equipos y arranca. Devuelve el nombre de quien tiene el primer turno. */
export async function startGame(host, expectedPlayers) {
  for (const name of expectedPlayers) await expect(host.locator(".roster")).toContainText(name);
  await host.getByRole("button", { name: "Armar 2 equipos al azar" }).click();
  await host.getByRole("button", { name: "Comenzar juego" }).click();
  await expect(host.locator(".turn-name")).toBeVisible();
  return (await host.locator(".turn-name").textContent()).trim();
}

/** De un grupo de páginas de jugadores, la que tiene el turno según el moderador. */
export async function currentPage(host, players) {
  const name = (await host.locator(".turn-name").textContent()).trim();
  const page = players[name];
  await expect(page.locator(".yours")).toBeVisible();
  return page;
}
