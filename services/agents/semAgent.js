import GrowthContent from "../../models/GrowthContent.js";
import GrowthTask from "../../models/GrowthTask.js";
import { askClaude, resetCallCounter } from "../claude.js";

const SYSTEM_PROMPT = `Eres el experto en SEM y Google Ads de Marisai. Tu objetivo es generar campañas de anuncios altamente efectivas para captar clientes que busquen crear aplicaciones, webs o SaaS con IA.

Generas:
1. Keywords sugeridas (con intención de búsqueda clara).
2. Títulos de anuncios (máx 30 caracteres).
3. Descripciones de anuncios (máx 90 caracteres).
4. Estrategia de puja sugerida.

Devuelve SOLO un objeto JSON con esta forma:
{
  "title": "Nombre de la campaña",
  "keywords": ["keyword1", "keyword2"],
  "ads": [
    { "headlines": ["H1", "H2", "H3"], "descriptions": ["D1", "D2"] }
  ],
  "strategy": "Descripción de la estrategia de puja y segmentación",
  "costUsdEstimate": 0
}`;

export async function runSemAgent() {
  resetCallCounter();
  const task = await GrowthTask.create({
    agent: "semAgent",
    type: "generar_ads",
    status: "en_progreso",
    startedAt: new Date(),
  });

  try {
    const prompt = "Genera una campaña de Google Ads para Marisai enfocada en 'crear SaaS con IA en minutos'.";
    const { text, model, usage } = await askClaude({ system: SYSTEM_PROMPT, prompt });
    
    const parsed = JSON.parse(text);
    const costUsdEstimate = ((usage.input_tokens || 0) / 1_000_000) * 3 + ((usage.output_tokens || 0) / 1_000_000) * 15;

    const content = await GrowthContent.create({
      topic: "Google Ads: SaaS con IA",
      type: "sem_campaign",
      title: parsed.title,
      bodyMarkdown: JSON.stringify(parsed, null, 2),
      status: "borrador",
      generatedByModel: model,
      costUsdEstimate
    });

    task.status = "completada";
    task.output = { contentId: content._id };
    task.finishedAt = new Date();
    await task.save();
    return content;
  } catch (err) {
    task.status = "fallida";
    task.error = err.message;
    await task.save();
    throw err;
  }
}
