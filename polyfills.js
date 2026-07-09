// Node 18 no expone `File` como variable global por defecto, pero algunas
// dependencias (cheerio, a través de undici) lo dan por hecho al cargarse.
// Esto provoca el error "ReferenceError: File is not defined" en el arranque.
// Este archivo debe importarse ANTES que cualquier otra cosa (server.js y
// los scripts de scripts/) para rellenar ese hueco antes de que nadie lo necesite.
import { File } from "node:buffer";

if (typeof globalThis.File === "undefined") {
  globalThis.File = File;
}
