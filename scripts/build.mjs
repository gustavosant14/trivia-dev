// Arma las páginas listas para publicar, cada una en un solo HTML:
//
//   dist/artifact/index.html  → claude.ai (la plataforma da la sala en vivo).
//                               También sirve suelta: sin sala, queda en modo pantalla única.
//   dist/netlify/index.html   → Netlify, con el adaptador de Supabase incluido.
//                               Solo se arma si hay SUPABASE_URL, SUPABASE_KEY y MOD_KEY
//                               (en el entorno o en un archivo .env; ver .env.example).
//
// Contenido del equipo: usa content/private.js si existe; si no, el ejemplo content/example.js.
// `--content=example` fuerza el ejemplo (lo usan las pruebas E2E).
//
// Uso: npm run build   |   npm run build:example
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");

const target = ["chrome100", "safari15", "firefox100"];

const forceExample = process.argv.includes("--content=example");
const usePrivate = !forceExample && existsSync(join(root, "content/private.js"));
// Condición de package.json "imports": #content → content/private.js en vez del ejemplo.
const conditions = usePrivate ? ["private-content"] : [];

async function bundle(entry, define = {}) {
  const result = await build({
    entryPoints: [join(root, entry)],
    bundle: true,
    format: "iife",
    target,
    write: false,
    minify: true,
    legalComments: "none",
    charset: "utf8",
    conditions,
    define,
  });
  // Un "</script>" dentro del código cerraría la etiqueta antes de tiempo.
  return result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
}

async function page({ platform = "" }) {
  const [template, css, app] = await Promise.all([
    readFile(join(root, "src/index.html"), "utf8"),
    readFile(join(root, "src/styles.css"), "utf8"),
    bundle("src/main.js"),
  ]);
  // Se reemplaza con funciones para que los "$" del código no se interpreten como patrones.
  return template
    .replace("<!-- @platform -->", () => platform)
    .replace("/* @styles */", () => css)
    .replace("/* @app */", () => app);
}

async function write(path, content) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
  console.log(`  ${path.replace(`${root}/`, "")}  ${(Buffer.byteLength(content) / 1024).toFixed(0)} KB`);
}

const { SUPABASE_URL, SUPABASE_KEY, MOD_KEY } = process.env;

await rm(dist, { recursive: true, force: true });
console.log(`Build (contenido: ${usePrivate ? "content/private.js" : "ejemplo"}):`);
await write(join(dist, "artifact/index.html"), await page({}));

if (SUPABASE_URL && SUPABASE_KEY && MOD_KEY) {
  const adapter = await bundle("adapters/supabase-room.js", {
    __SUPABASE_URL__: JSON.stringify(SUPABASE_URL),
    __SUPABASE_KEY__: JSON.stringify(SUPABASE_KEY),
    __MOD_KEY_HASH__: JSON.stringify(createHash("sha256").update(MOD_KEY).digest("hex")),
  });
  await write(join(dist, "netlify/index.html"), await page({ platform: `<script>${adapter}</script>` }));
} else {
  console.log("  (sin SUPABASE_URL / SUPABASE_KEY / MOD_KEY: no se armó la versión de Netlify)");
}
