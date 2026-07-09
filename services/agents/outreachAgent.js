import GrowthContent from "../../models/GrowthContent.js";
import GrowthTask from "../../models/GrowthTask.js";
import { askClaude, resetCallCounter } from "../claude.js";

const SYSTEM_PROMPT = `Eres el Business Development Representative (BDR) de Marisai. Tu trabajo es buscar oportunidades de negocio y preparar emails de prospección en frío (cold email) que no parezcan spam.

Enfoque: Ayudar a empresas (inmobiliarias, clínicas, startups) a automatizar sus procesos creando apps personalizadas con Marisai.

Devuelve SOLO un objeto JSON:
{
  "target_industry": "Sector",
  "subject": "Asunto del email",
  "body": "Cuerpo del email personalizado",
  "reasoning": "Por qué este sector y este ángulo"
}`;

export async function runOutreachAgent() {
  resetCallCounter();
  const task = await GrowthTask.create({
    agent: "outreachAgent",
    type: "generar_outreach",
    status: "en_progreso",
    startedAt: new Date(),
  });

  try {
    const prompt = "Genera una propuesta de outreach para el sector 'Inmobiliario en España' explicando cómo una app de IA puede gestionar sus leads automáticamente.";
    const { text, model, usage } = await askClaude({ system: SYSTEM_PROMPT, prompt });
    
    const parsed = JSON.parse(text);
    const costUsdEstimate = ((usage.input_tokens || 0) / 1_000_000) * 3 + ((usage.output_tokens || 0) / 1_000_000) * 15;

    const content = await GrowthContent.create({
      topic: `Outreach: ${parsed.target_industry}`,
      type: "outreach_email",
      title: parsed.subject,
      bodyMarkdown: parsed.body,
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
