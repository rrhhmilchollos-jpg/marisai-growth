import "../polyfills.js";
import "dotenv/config";
import { connectDB } from "../db.js";
import { runContentAgent } from "../services/agents/seoGeoContentAgent.js";

connectDB()
  .then(() => runContentAgent())
  .then((content) => {
    console.log(content ? `Generado: ${content.title} (estado: ${content.status})` : "No había temas pendientes.");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Error:", err.message);
    process.exit(1);
  });
