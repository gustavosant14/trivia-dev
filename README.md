# Trivia Dev

Trivia en vivo para dinámicas de equipos de desarrollo: dos equipos, un tablero de 6 categorías con
casillas de 10 a 40 puntos, preguntas sobre el equipo y una ronda relámpago al final. Cada persona juega desde su
celular y una persona modera desde la pantalla compartida.

- **Jugadores:** el link donde lo publiques (ver [Publicar](#publicar)).
- **Moderador:** el mismo link con `?moderador=<clave>` (pídele la clave a quien administra el juego).

## Cómo se juega

1. El moderador abre su link y comparte pantalla. Los jugadores entran escaneando el QR o con el link, y eligen
   nombre, avatar y color.
2. El moderador arma 2 equipos al azar. Los turnos se alternan entre equipos.
3. A quien le toca elige categoría y puntaje y tiene **8 segundos** para responder. Si acierta rápido gana hasta
   **+10 de bono**. Las preguntas 🎤 se responden en voz alta y el moderador decide.
4. Nadie recibe preguntas sobre sí mismo, y no se repiten preguntas entre partidas.
5. Al terminar el tablero viene la ⚡ ronda relámpago y después el ganador, los destacados y el ranking.

Todo lo que puede hacer el moderador está en **[docs/MODERADOR.md](docs/MODERADOR.md)**.

## Desarrollo

Requiere Node 20 o más nuevo (`.nvmrc` dice 24).

```bash
npm install
npm run dev        # build + servidor en http://127.0.0.1:4173
```

- `http://127.0.0.1:4173/artifact/`: la página sin sala en vivo (modo pantalla única), para probar rápido.
- `http://127.0.0.1:4173/netlify/?moderador=<MOD_KEY>&sala=prueba`: la versión de Netlify contra Supabase de verdad
  (necesita el `.env`, ver abajo). Abre `http://127.0.0.1:4173/netlify/?sala=prueba` en otra ventana privada para
  jugar como jugador.

| Comando                  | Qué hace                                                           |
| ------------------------ | ------------------------------------------------------------------ |
| `npm run build`          | Arma `dist/artifact/index.html` y, si hay `.env`, `dist/netlify/`. |
| `npm run test:private`   | Pruebas unitarias con tu `content/private.js`.                     |
| `npm test`               | Pruebas unitarias (motor, banco de preguntas, clave).              |
| `npm run test:e2e`       | Pruebas E2E con Playwright: partidas con varias pantallas.         |
| `npm run check`          | Lint + formato + pruebas unitarias (lo mismo que corre CI).        |
| `npm run lint`           | ESLint.                                                            |
| `npm run format`         | Prettier.                                                          |
| `npm run docs:questions` | Genera `docs/PREGUNTAS.md`: el banco con respuestas (no se sube).  |
| `npm run deploy:netlify` | Build y publicación en Netlify (necesita `netlify login`).         |

La primera vez que corras las E2E en una máquina sin Google Chrome: `npx playwright install chromium`.

### Agregar o cambiar preguntas

Las preguntas generales están en [`src/data/questions.js`](src/data/questions.js), con el formato explicado al
inicio del archivo. Agrega las nuevas **al final** de cada lista: el id de cada pregunta es su posición y el juego lo
usa para recordar cuáles ya salieron. Si una pregunta todavía no tiene respuesta confirmada, márcala con
`pending: true`.

Después corre `npm test`: revisa el formato, que no haya repetidas y que alcancen las alternativas.

### Contenido del equipo

Lo propio de cada equipo no está en el repo: la lista de asistentes, los apodos, una categoría propia (por ejemplo,
sobre la empresa) y las preguntas sobre las personas del equipo.

- [`content/example.js`](content/example.js) trae un equipo inventado para que el juego funcione recién clonado.
- Para tu equipo, copia ese archivo como `content/private.js` y cámbialo. Está en `.gitignore`: **guarda una copia
  aparte**, porque no queda en GitHub.
- `npm run build` usa `content/private.js` si existe. `npm run test:private` revisa tu contenido con las pruebas.

Las preguntas sobre el equipo dicen de quién tratan (`about`): a esa persona nunca le toca responderlas, aunque entre
con un apodo de `ALIASES`.

## Publicar

### Netlify

1. Copia `.env.example` como `.env` y completa `SUPABASE_URL`, `SUPABASE_KEY` (llave pública _anon_) y `MOD_KEY`
   (la clave del link de moderador). El `.env` no se sube al repo.
2. `npm run deploy:netlify`.

El proyecto de Supabase (plan gratis) se pausa si pasa una semana sin uso. Antes de cada dinámica, abre el link de
jugadores y revisa que diga "Sala en vivo"; si no, reactívalo desde supabase.com.

### claude.ai

Publica `dist/artifact/index.html` como artifact. En claude.ai el dueño del artifact es el moderador y los jugadores
entran con el link compartido (necesitan cuenta de Claude).

## Documentación

- [docs/MODERADOR.md](docs/MODERADOR.md): cómo funciona el moderador, la consola, atajos y problemas comunes.
- [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md): estructura del código, estado, protocolo y decisiones.

> **Spoiler:** `src/data/questions.js` tiene las respuestas de las preguntas generales. Si vas a jugar, no lo abras 😉
