// Al aprobar una pieza de contenido, en vez de publicarla directamente,
// abrimos un Pull Request en el repo de Marisai con el archivo ya listo.
// Así el contenido generado por el agente pasa por el mismo control que
// cualquier otro cambio: Maria revisa el diff y le da "Merge" cuando quiera
// que salga en producción. Nunca se toca `main` directamente.
//
// Requiere GITHUB_TOKEN (fine-grained, con permiso de escritura SOLO sobre
// el repo de Marisai) y GITHUB_REPO configurados. Si no están, el contenido
// aprobado se queda en estado "aprobado" esperando publicación manual.
const API = "https://api.github.com";

async function gh(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Error ${res.status} llamando a la API de GitHub`);
  }
  return data;
}

export function githubConfigured() {
  return Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_REPO);
}

export async function openContentPullRequest(content) {
  const repo = process.env.GITHUB_REPO;
  const contentPath = process.env.GITHUB_CONTENT_PATH || "content/blog";
  const branch = `growth-agent/${content.slug}-${Date.now()}`;

  const { default_branch: baseBranch } = await gh(`/repos/${repo}`);
  const baseRef = await gh(`/repos/${repo}/git/ref/heads/${baseBranch}`);
  const baseSha = baseRef.object.sha;

  await gh(`/repos/${repo}/git/refs`, {
    method: "POST",
    body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: baseSha }),
  });

  const frontmatter = [
    "---",
    `title: "${content.title.replace(/"/g, '\\"')}"`,
    `description: "${content.metaDescription.replace(/"/g, '\\"')}"`,
    `slug: "${content.slug}"`,
    `date: "${new Date().toISOString().slice(0, 10)}"`,
    "generatedBy: marisai-growth",
    "---",
    "",
  ].join("\n");
  const fileContent = frontmatter + content.bodyMarkdown;
  const filePath = `${contentPath}/${content.slug}.md`;

  await gh(`/repos/${repo}/contents/${filePath}`, {
    method: "PUT",
    body: JSON.stringify({
      message: `growth: añade "${content.title}"`,
      content: Buffer.from(fileContent, "utf8").toString("base64"),
      branch,
    }),
  });

  const pr = await gh(`/repos/${repo}/pulls`, {
    method: "POST",
    body: JSON.stringify({
      title: `[Growth] ${content.title}`,
      head: branch,
      base: baseBranch,
      body:
        `Contenido generado automáticamente por el SEO+GEO Content Agent.\n\n` +
        `**Tema:** ${content.topic}\n**Tipo:** ${content.type}\n\n` +
        (content.reviewNote ? `⚠️ **Revisar antes de mergear:**\n${content.reviewNote}\n\n` : "") +
        `Revisa el contenido y dale Merge cuando quieras que salga en producción.`,
    }),
  });

  return { branch, prUrl: pr.html_url };
}
