import { Router } from "express";
import GrowthTask from "../models/GrowthTask.js";
import { runContentAgent } from "../services/agents/seoGeoContentAgent.js";
import { runCompetitorAgent } from "../services/agents/competitorAgent.js";
import { runSemAgent } from "../services/agents/semAgent.js";
import { runSocialAgent } from "../services/agents/socialAgent.js";
import { runOutreachAgent } from "../services/agents/outreachAgent.js";
import GrowthContent from "../models/GrowthContent.js";

const router = Router();

// GET /api/tasks — log de lo que han hecho los agentes, más recientes primero
router.get("/", async (req, res) => {
  const tasks = await GrowthTask.find().sort({ createdAt: -1 }).limit(100);
  res.json(tasks);
});

// POST /api/tasks/run/content-agent — disparo manual, además del cron diario
router.post("/run/content-agent", async (req, res) => {
  try {
    const content = await runContentAgent();
    res.json({ ok: true, content });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/tasks/run/competitor-agent
router.post("/run/competitor-agent", async (req, res) => {
  try {
    const results = await runCompetitorAgent();
    res.json({ ok: true, results });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/tasks/run/sem-agent
router.post("/run/sem-agent", async (req, res) => {
  try {
    const content = await runSemAgent();
    res.json({ ok: true, content });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/tasks/run/social-agent
router.post("/run/social-agent", async (req, res) => {
  try {
    // Busca el último contenido aprobado para basar el post
    const lastApproved = await GrowthContent.findOne({ status: "aprobado" }).sort({ createdAt: -1 });
    if (!lastApproved) return res.status(400).json({ ok: false, error: "No hay contenido aprobado para generar posts sociales" });
    const content = await runSocialAgent(lastApproved);
    res.json({ ok: true, content });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/tasks/run/outreach-agent
router.post("/run/outreach-agent", async (req, res) => {
  try {
    const content = await runOutreachAgent();
    res.json({ ok: true, content });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

export default router;
