import GrowthContent from "../../models/GrowthContent.js";
import GrowthTask from "../../models/GrowthTask.js";
import { askClaude, resetCallCounter } from "../claude.js";

const SYSTEM_PROMPT = `Eres el Social Media Manager de Marisai. Tu tarea es convertir artículos aprobados o novedades técnicas en posts virales y profesionales para X (Twitter) y LinkedIn.

Reglas:
1. X: Hilos o posts cortos, con ganchos fuertes.
2. LinkedIn: Tono profesional pero cercano, enfocado en negocio y eficiencia.

Devuelve SOLO un objeto JSON:
{
  "platform": "X | LinkedIn | Ambos",
  "content": "Texto del post o hilo",
  "hashtags": ["#tag1", "#tag2"]
}`;

export async function runSocialAgent(sourceContent) {
  resetCallCounter();
  const task = await GrowthTask.create({
    agent: "socialAgent",
    type: "generar_social",
    status: "en_progreso",
    startedAt: new Date(),
  });

  try {
    const prompt = `Crea posts para redes sociales basados en este contenido: ${sourceContent.title}\n\n${sourceContent.bodyMarkdown.slice(0, 2000)}`;
    const { text, model, usage } = await askClaude({ system: SYSTEM_PROMPT, prompt });
    
    const parsed = JSON.parse(text);
    const costUsdEstimate = ((usage.input_tokens || 0) / 1_000_000) * 3 + ((usage.output_tokens || 0) / 1_000_000) * 15;

    const content = await GrowthContent.create({
      topic: `Social: ${sourceContent.title}`,
      type: "social_post",
      title: `Post para ${parsed.platform}`,
      bodyMarkdown: parsed.content,
      status: "borrador",
      generatedByModel: model,
      costUsdEstimate
    });

    task.status = "completada";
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
