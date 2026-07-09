// Envoltorio fino sobre la API de mensajes de Anthropic (api.anthropic.com),
// pensado para que un agente automático nunca pueda hacer más llamadas de
// las permitidas en una ejecución (protección de coste ante bugs).
const API_URL = "https://api.anthropic.com/v1/messages";
const API_VERSION = "2023-06-01";

// Modelo por defecto: Claude Sonnet 5. Se puede sobreescribir por variable
// de entorno si Maria quiere usar otro modelo (p.ej. uno más barato para
// borradores rápidos).
const DEFAULT_MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5";

let callsThisRun = 0;

export function resetCallCounter() {
  callsThisRun = 0;
}

export async function askClaude({ system, prompt, maxTokens = 4000, model = DEFAULT_MODEL }) {
  const limit = Number(process.env.CONTENT_AGENT_MAX_CALLS_PER_RUN || 3);
  if (callsThisRun >= limit) {
    throw new Error(`Límite de ${limit} llamadas a Claude por ejecución alcanzado (protección de gasto). Sube CONTENT_AGENT_MAX_CALLS_PER_RUN si quieres más.`);
  }
  callsThisRun += 1;

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Falta la variable de entorno ANTHROPIC_API_KEY");

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": API_VERSION,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    const message = data?.error?.message || `Error ${res.status} llamando a la API de Anthropic`;
    throw new Error(message);
  }

  const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
  const usage = data.usage || {};
  return { text, model, usage };
}
