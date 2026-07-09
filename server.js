import "./polyfills.js";
import "dotenv/config";
import express from "express";
import cors from "cors";
import cron from "node-cron";
import path from "path";
import { fileURLToPath } from "url";
import { connectDB } from "./db.js";

import contentRouter from "./routes/content.js";
import tasksRouter from "./routes/tasks.js";
import { runContentAgent } from "./services/agents/seoGeoContentAgent.js";
import { runCompetitorAgent } from "./services/agents/competitorAgent.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(cors());
app.use(express.json());

// Basic Auth muy simple para que el panel y la API no queden abiertos al
// mundo. Suficiente para uso interno de una sola persona; si en el futuro
// das acceso a más gente, esto habría que cambiarlo por algo como Clerk.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, encoded] = header.split(" ");
  if (scheme !== "Basic" || !encoded) {
    res.set("WWW-Authenticate", "Basic");
    return res.status(401).send("Autenticación requerida");
  }
  const [user, password] = Buffer.from(encoded, "base64").toString().split(":");
  if (user !== process.env.ADMIN_USER || password !== process.env.ADMIN_PASSWORD) {
    res.set("WWW-Authenticate", "Basic");
    return res.status(401).send("Credenciales incorrectas");
  }
  next();
}

app.use(requireAuth);
app.use(express.static(path.join(__dirname, "public")));

app.use("/api/content", contentRouter);
app.use("/api/tasks", tasksRouter);

app.get("/health", (req, res) => res.json({ ok: true }));

app.use((err, req, res, next) => {
  console.error("[server] Error no controlado:", err);
  res.status(500).json({ error: "Error interno del servidor" });
});

const PORT = process.env.PORT || 4100;

connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`[server] marisai-growth escuchando en el puerto ${PORT}`));

    // Competitor Agent: todos los días a las 06:00 (antes que el Content
    // Agent, para que este último tenga snapshots frescos que citar).
    cron.schedule("0 6 * * *", async () => {
      console.log("[cron] Ejecutando competitorAgent...");
      try {
        await runCompetitorAgent();
      } catch (err) {
        console.error("[cron] competitorAgent falló:", err.message);
      }
    });

    // Content Agent: todos los días a las 07:00, genera UNA pieza (limitado
    // a propósito — mejor pocas piezas bien revisadas que muchas sin control).
    cron.schedule("0 7 * * *", async () => {
      console.log("[cron] Ejecutando seoGeoContentAgent...");
      try {
        await runContentAgent();
      } catch (err) {
        console.error("[cron] seoGeoContentAgent falló:", err.message);
      }
    });
  })
  .catch((err) => {
    console.error("[server] No se pudo conectar a MongoDB, el servidor no arranca:", err.message);
    process.exit(1);
  });
