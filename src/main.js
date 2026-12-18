// Punto de entrada: conecta la interfaz con la sala y arranca.
import { app } from "./app.js";
import { connect } from "./net/sync.js";
import { toast } from "./ui/effects.js";
import { bindEvents } from "./ui/events.js";
import { render } from "./ui/render.js";
import { sound } from "./ui/sound.js";

app.render = render;
app.notify = (message) => {
  toast(message);
  sound.play("join");
};

bindEvents();
render();
connect().catch((err) => {
  console.error("No se pudo iniciar la sala", err);
  app.ready = true;
  app.roomFailed = true;
  render();
});
