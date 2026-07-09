import crypto from "crypto";
import * as cheerio from "cheerio";
import CompetitorSnapshot from "../../models/CompetitorSnapshot.js";
import GrowthTask from "../../models/GrowthTask.js";
import { COMPETITORS } from "../../utils/catalog.js";

function extractReadableText(html) {
  const $ = cheerio.load(html);
  $("script, style, noscript, svg").remove();
  return $("body").text().replace(/\s+/g, " ").trim().slice(0, 15000); // límite razonable
}

function hash(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

async function checkCompetitor(competitor) {
  const res = await fetch(competitor.url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; MarisaiGrowthBot/1.0)" },
  });
  if (!res.ok) throw new Error(`No se pudo leer ${competitor.url} (status ${res.status})`);
  const html = await res.text();
  const contentText = extractReadableText(html);
  const contentHash = hash(contentText);

  const last = await CompetitorSnapshot.findOne({ competitor: competitor.name }).sort({ capturedAt: -1 });

  await CompetitorSnapshot.create({
    competitor: competitor.name,
    url: competitor.url,
    contentText,
    contentHash,
  });

  if (last && last.contentHash !== contentHash) {
    await GrowthTask.create({
      agent: "competitorAgent",
      type: "cambio_detectado",
      status: "completada",
      input: { competitor: competitor.name, url: competitor.url },
      output: { message: `Se detectó un cambio en la página de ${competitor.name}. Revisa si es un cambio de precio o de features antes de actualizar la comparativa.` },
      finishedAt: new Date(),
    });
    return { competitor: competitor.name, changed: true };
  }
  return { competitor: competitor.name, changed: false };
}

// Se ejecuta una vez al día (ver server.js). Recorre todos los competidores
// y guarda un snapshot de cada uno, avisando si algo cambió desde ayer.
export async function runCompetitorAgent() {
  const results = [];
  for (const competitor of COMPETITORS) {
    const task = await GrowthTask.create({
      agent: "competitorAgent",
      type: "revisar_competidor",
      status: "en_progreso",
      input: { competitor: competitor.name },
      startedAt: new Date(),
    });
    try {
      const result = await checkCompetitor(competitor);
      task.status = "completada";
      task.output = result;
      task.finishedAt = new Date();
      await task.save();
      results.push(result);
    } catch (err) {
      task.status = "fallida";
      task.error = err.message;
      task.finishedAt = new Date();
      await task.save();
      console.error(`[competitorAgent] Error revisando ${competitor.name}:`, err.message);
      results.push({ competitor: competitor.name, error: err.message });
    }
  }
  return results;
}

// Devuelve el último snapshot guardado de un competidor, o null si no hay ninguno.
export async function getLatestSnapshot(competitorName) {
  return CompetitorSnapshot.findOne({ competitor: competitorName }).sort({ capturedAt: -1 });
}
