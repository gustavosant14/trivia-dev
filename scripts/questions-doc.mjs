// Genera docs/PREGUNTAS.md (banco legible, con respuestas) a partir de src/data/questions.js y del
// contenido del equipo (content/private.js si existe; si no, el ejemplo).
// El archivo no se sube al repo: es para quien modera.
// Uso: npm run docs:questions   (vuelve a correrlo después de cambiar preguntas)
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { POINTS } from "../src/config.js";
import { TEAM_CAT, aboutLabel } from "../src/core/bank.js";
import { buildCats } from "../src/data/questions.js";

const privateUrl = new URL("../content/private.js", import.meta.url);
const content = await import(existsSync(privateUrl) ? privateUrl : new URL("../content/example.js", import.meta.url));
const CATS = buildCats(content.CUSTOM_CATS);
const { TEAM_Q } = content;

const answer = (q) => (q.oral ? `🎤 ${q.ans}` : q.opts[q.a]);
const options = (q) => (q.oral ? "" : ` _(${q.opts.join(" / ")})_`);
const line = (id, q) =>
  `- \`${id}\` ${q.q} → **${answer(q)}**${options(q)}${q.pending ? " ⏸️ _pendiente: no sale en el juego_" : ""}`;

const out = [
  "# Banco de preguntas",
  "",
  "> Generado con `npm run docs:questions` a partir de `src/data/questions.js` y `content/`. No lo edites a mano.",
  "",
  "- 🎤 = pregunta abierta: se responde en voz alta y el moderador marca ✓ / ✗.",
  "- ⏸️ = pendiente: le falta la respuesta confirmada y no sale en el juego hasta completarla.",
  "- El id es la posición: `cg13` = Cultura General, 10 pts, alternativa 3. Por eso las preguntas nuevas van al final de cada lista.",
  "",
];

let total = 0;
for (const c of CATS.filter((c) => c.id !== TEAM_CAT)) {
  out.push(`## ${c.name} (\`${c.id}\`)`, "");
  for (const p of POINTS) {
    const list = c.qs[p] || [];
    out.push(`**${p} pts**`, "");
    list.forEach((q, i) => out.push(line(`${c.id}${p / 10}${i}`, q)));
    total += list.filter((q) => !q.pending).length;
    out.push("");
  }
}

out.push("## Datos del Equipo (`eq`) y ronda relámpago", "");
out.push("Cada casilla saca una pregunta de su nivel. A quien responde nunca le toca una pregunta sobre sí mismo.", "");
TEAM_Q.forEach((q, i) => out.push(line(`t${i}`, { ...q, q: `[${q.tier} pts · sobre ${aboutLabel(q.about)}] ${q.q}` })));
total += TEAM_Q.filter((q) => !q.pending).length;
out.push("", `**Total en juego: ${total} preguntas.**`, "");

await writeFile(new URL("../docs/PREGUNTAS.md", import.meta.url), out.join("\n"));
console.log(`docs/PREGUNTAS.md: ${total} preguntas`);
