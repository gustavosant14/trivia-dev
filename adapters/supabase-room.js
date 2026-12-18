// Adaptador para jugar fuera de claude.ai (Netlify).
//
// El juego habla con `window.claude.use("room" | "db" | "user")`, que en claude.ai da la plataforma.
// Este archivo arma lo mismo con Supabase Realtime:
//   - room: canal `trivia-<sala>` con presencia (quién está) y mensajes "state" / "act".
//   - db:   la partida del moderador guardada en su navegador, para recargar sin perderla.
//   - user: isOwner() es true si el link trae ?moderador=<clave> y la clave es correcta.
//   - joinUrl(): link para jugadores (para el QR y el botón "Copiar link").
//
// El build reemplaza __SUPABASE_URL__, __SUPABASE_KEY__ y __MOD_KEY_HASH__ (ver scripts/build.mjs).
import { RealtimeClient } from "@supabase/realtime-js";
import { isModeratorKey, playerUrl } from "./mod-key.js";

const SUBSCRIBE_TIMEOUT_MS = 8000;
const params = new URLSearchParams(location.search);
const roomName = `trivia-${params.get("sala") || "principal"}`;
const isModerator = isModeratorKey(params.get("moderador"), __MOD_KEY_HASH__);

function connectRoom() {
  return new Promise((resolve) => {
    // Igual que lo arma supabase-js, pero solo con la parte de Realtime (mucho más liviano).
    const client = new RealtimeClient(new URL("realtime/v1", `${__SUPABASE_URL__}/`).href, {
      params: { apikey: __SUPABASE_KEY__ },
      accessToken: async () => __SUPABASE_KEY__,
    });
    const key = Math.random().toString(36).slice(2);
    const channel = client.channel(roomName, { config: { presence: { key }, broadcast: { self: false } } });
    const peerHandlers = [];
    const topicHandlers = {};
    let peers = [];
    let mine = {};
    let lastTracked = "";
    let settled = false;
    const settle = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    for (const topic of ["state", "act"]) {
      channel.on("broadcast", { event: topic }, (msg) => {
        for (const fn of topicHandlers[topic] || []) fn({ topic, data: msg.payload?.data, isMe: false });
      });
    }
    const emitPeers = () => peerHandlers.forEach((h) => h({ peers, joined: [], left: [], updated: [] }));
    channel.on("presence", { event: "sync" }, () => {
      peers = Object.entries(channel.presenceState()).map(([k, metas]) => {
        // eslint-disable-next-line no-unused-vars
        const { presence_ref, ...presence } = metas[metas.length - 1] || {};
        return { peer: k, isMe: k === key, presence, updatedAt: Date.now() };
      });
      emitPeers();
    });

    const room = {
      async presence(patch) {
        mine = { ...mine, ...patch };
        for (const k of Object.keys(mine)) if (mine[k] === null) delete mine[k];
        // El estado completo del moderador viaja por mensaje (Supabase limita la frecuencia de la
        // presencia), así que en la presencia va solo lo liviano.
        // eslint-disable-next-line no-unused-vars
        const { state, ...light } = mine;
        const snapshot = JSON.stringify(light);
        if (snapshot === lastTracked) return;
        lastTracked = snapshot;
        await channel.track(light);
      },
      onPeers(handler) {
        peerHandlers.push(handler);
        setTimeout(() => handler({ peers, joined: [], left: [], updated: [] }), 0);
        return () => {};
      },
      async emit(topic, data) {
        await channel.send({ type: "broadcast", event: topic, payload: { data } });
      },
      on(topic, fn) {
        (topicHandlers[topic] = topicHandlers[topic] || []).push(fn);
        return () => (topicHandlers[topic] = topicHandlers[topic].filter((f) => f !== fn));
      },
      connected: () => true,
    };

    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") settle(room);
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") settle(null);
    });
    setTimeout(() => settle(null), SUBSCRIBE_TIMEOUT_MS);
  });
}

// La partida del moderador, guardada por sala en este navegador.
const storageKey = (path) => `trivia-db:${roomName}:${path}`;
const db = {
  doc: (path) => ({
    async get() {
      try {
        const raw = localStorage.getItem(storageKey(path));
        return { exists: !!raw, data: () => JSON.parse(raw) };
      } catch {
        return { exists: false, data: () => undefined };
      }
    },
    async set(data) {
      try {
        localStorage.setItem(storageKey(path), JSON.stringify(data));
      } catch {
        // Sin almacenamiento: al recargar se pierde la partida, pero el juego sigue.
      }
    },
    onSnapshot: () => () => {},
  }),
};

if (!window.claude) {
  const room = connectRoom();
  window.claude = {
    use: (name) => {
      if (name === "room") return room;
      if (name === "db") return isModerator.then((ok) => (ok ? db : null));
      if (name === "user") return Promise.resolve({ isOwner: () => isModerator });
      return Promise.resolve(null);
    },
    joinUrl: () => playerUrl(location.href),
  };
}
