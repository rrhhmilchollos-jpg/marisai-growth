import { Router } from "express";
import GrowthContent from "../models/GrowthContent.js";
import { githubConfigured, openContentPullRequest } from "../services/github.js";

const router = Router();

// GET /api/content?status=borrador
router.get("/", async (req, res) => {
  const { status } = req.query;
  const filter = status ? { status } : {};
  const items = await GrowthContent.find(filter).sort({ createdAt: -1 });
  res.json(items);
});

router.get("/:id", async (req, res) => {
  const item = await GrowthContent.findById(req.params.id);
  if (!item) return res.status(404).json({ error: "No encontrado" });
  res.json(item);
});

// PATCH /api/content/:id — editar el contenido antes de aprobar (Maria puede corregir texto)
router.patch("/:id", async (req, res) => {
  const allowed = ["title", "metaDescription", "bodyMarkdown", "schemaJsonLd"];
  const updates = {};
  for (const key of allowed) if (req.body[key] !== undefined) updates[key] = req.body[key];
  const item = await GrowthContent.findByIdAndUpdate(req.params.id, updates, { new: true });
  if (!item) return res.status(404).json({ error: "No encontrado" });
  res.json(item);
});

// POST /api/content/:id/approve — aprueba y, si GitHub está configurado, abre el PR
router.post("/:id/approve", async (req, res) => {
  const item = await GrowthContent.findById(req.params.id);
  if (!item) return res.status(404).json({ error: "No encontrado" });

  item.status = "aprobado";

  if (githubConfigured()) {
    try {
      const { branch, prUrl } = await openContentPullRequest(item);
      item.githubBranch = branch;
      item.githubPrUrl = prUrl;
    } catch (err) {
      console.error("[content] Error abriendo el Pull Request:", err.message);
      return res.status(207).json({
        item,
        warning: `Se aprobó, pero no se pudo abrir el Pull Request automáticamente: ${err.message}. Revisa GITHUB_TOKEN / GITHUB_REPO / GITHUB_CONTENT_PATH.`,
      });
    }
  }

  await item.save();
  res.json({ item });
});

// POST /api/content/:id/reject  { note }
router.post("/:id/reject", async (req, res) => {
  const item = await GrowthContent.findByIdAndUpdate(
    req.params.id,
    { status: "rechazado", reviewNote: req.body.note || "" },
    { new: true }
  );
  if (!item) return res.status(404).json({ error: "No encontrado" });
  res.json(item);
});

// POST /api/content/:id/mark-published — marcar a mano una vez hayas hecho merge del PR
router.post("/:id/mark-published", async (req, res) => {
  const item = await GrowthContent.findByIdAndUpdate(req.params.id, { status: "publicado" }, { new: true });
  if (!item) return res.status(404).json({ error: "No encontrado" });
  res.json(item);
});

export default router;
