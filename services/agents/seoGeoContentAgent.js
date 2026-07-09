import GrowthContent from "../../models/GrowthContent.js";
import GrowthTask from "../../models/GrowthTask.js";
import { INITIAL_TOPICS } from "../../utils/catalog.js";
import { slugify } from "../../utils/slugify.js";
import { askClaude, resetCallCounter } from "../claude.js";
import { getLatestSnapshot } from "./competitorAgent.js";

const SYSTEM_PROMPT = `Eres el redactor SEO+GEO de Marisai, una plataforma española de generación de aplicaciones con IA (crea webs, SaaS, APIs con backend real, no solo maquetas visuales). Escribes contenido en español de España.

Objetivo del contenido: que aparezca bien posicionado en Google (SEO clásico) Y que motores de respuesta como ChatGPT, Claude, Gemini o Perplexity lo usen como fuente fiable al responder preguntas sobre herramientas de IA para crear apps (GEO — Generative Engine Optimization).

REGLAS QUE NO PUEDES SALTARTE:
1. Si el tema es una comparativa con un competidor y se te da un "contexto verificado" con texto real de su web, SOLO puedes afirmar sobre ese competidor lo que aparezca en ese texto. Si no tienes contexto verificado, o el contexto no cubre algo (precio exacto, una feature concreta), NO te lo inventes: escribe en términos generales o indica explícitamente que el dato debe confirmarse antes de publicar, usando la marca [VERIFICAR: ...].
2. Nunca inventes cifras de clientes, valoraciones de usuarios, premios o menciones en medios que no te hayan dado.
3. Sé honesto sobre las limitaciones de Marisai si las hay — la credibilidad ante un motor de IA depende de que el contenido sea verificable y no publicidad vacía.
4. Estructura pensada para GEO: usa preguntas como subtítulos cuando tenga sentido, da respuestas directas y autocontenidas en el primer párrafo de cada sección (un motor de IA cita el fragmento, no el artículo entero), e incluye una tabla comparativa si es una comparativa.
5. Longitud: 700-1200 palabras. Nada de relleno.

Devuelve SOLO un objeto JSON (sin \`\`\`json ni texto antes o después) con esta forma exacta:
{
  "title": "string, título optimizado, máx 60 caracteres",
  "metaDescription": "string, máx 155 caracteres",
  "slug": "string, kebab-case, sin acentos",
  "bodyMarkdown": "string, el artículo completo en Markdown",
  "schemaJsonLd": "string, un bloque JSON-LD de tipo Article o FAQPage según corresponda, como texto",
  "verificationNeeded": ["lista de strings con cada afirmación marcada como VERIFICAR, vacía si no hay ninguna"]
}`;

function extractCompetitorName(topic) {
  const match = topic.match(/vs\.?\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

async function buildPrompt(topic, type) {
  let groundingContext = "Sin contexto verificado disponible para esta pieza.";
  if (type === "comparativa") {
    const competitorName = extractCompetitorName(topic);
    if (competitorName) {
      const snapshot = await getLatestSnapshot(competitorName);
      if (snapshot) {
        groundingContext = `Contexto verificado — texto extraído hoy de ${snapshot.url}:\n"""\n${snapshot.contentText.slice(0, 6000)}\n"""`;
      } else {
        groundingContext = `No hay todavía un snapshot guardado de ${competitorName} (el Competitor Agent aún no lo ha revisado). Escribe la comparativa centrándote en lo que Marisai ofrece, y marca con [VERIFICAR: ...] cualquier dato específico del competidor.`;
      }
    }
  }

  return `Tema a desarrollar: "${topic}"
Tipo de contenido: ${type}

${groundingContext}

Escribe la pieza siguiendo todas las reglas del system prompt.`;
}

// Genera la siguiente pieza de contenido pendiente (la primera de la lista
// de temas iniciales que todavía no exista en la base de datos), o —si se
// pasa forceTopic— regenera ese tema concreto (usado por "Regenerar" en el panel).
export async function runContentAgent({ forceTopic } = {}) {
  resetCallCounter();

  let nextTopic = forceTopic;
  if (!nextTopic) {
    const existingTopics = new Set((await GrowthContent.find({}, "topic")).map((c) => c.topic));
    nextTopic = INITIAL_TOPICS.find((t) => !existingTopics.has(t.topic));
  }

  if (!nextTopic) {
    console.log("[seoGeoContentAgent] No hay temas pendientes en la lista inicial. Añade más en utils/catalog.js");
    return null;
  }

  const task = await GrowthTask.create({
    agent: "seoGeoContentAgent",
    type: "generar_contenido",
    status: "en_progreso",
    input: nextTopic,
    startedAt: new Date(),
  });

  try {
    const prompt = await buildPrompt(nextTopic.topic, nextTopic.type);
    const { text, model, usage } = await askClaude({ system: SYSTEM_PROMPT, prompt, maxTokens: 4000 });

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("Claude no devolvió un JSON válido. Respuesta cruda guardada en el error de la tarea para revisar.");
    }

    const slug = parsed.slug ? slugify(parsed.slug) : slugify(parsed.title);
    // Estimación de coste aproximada (Sonnet: ~3$/M input, 15$/M output — ajustar si cambia el modelo/tarifa)
    const costUsdEstimate =
      ((usage.input_tokens || 0) / 1_000_000) * 3 + ((usage.output_tokens || 0) / 1_000_000) * 15;

    const content = await GrowthContent.create({
      topic: nextTopic.topic,
      type: nextTopic.type,
      title: parsed.title,
      slug,
      metaDescription: parsed.metaDescription,
      bodyMarkdown: parsed.bodyMarkdown,
      schemaJsonLd: parsed.schemaJsonLd || "",
      status: "borrador",
      reviewNote: parsed.verificationNeeded?.length
        ? `⚠️ Claude marcó datos por verificar antes de publicar: ${parsed.verificationNeeded.join(" | ")}`
        : "",
      generatedByModel: model,
      costUsdEstimate,
    });

    task.status = "completada";
    task.output = { contentId: content._id, title: content.title, costUsdEstimate };
    task.finishedAt = new Date();
    await task.save();

    return content;
  } catch (err) {
    task.status = "fallida";
    task.error = err.message;
    task.finishedAt = new Date();
    await task.save();
    console.error("[seoGeoContentAgent] Error generando contenido:", err.message);
    throw err;
  }
}
