import mongoose from "mongoose";

const GrowthTaskSchema = new mongoose.Schema(
  {
    agent: { type: String, required: true }, // "seoGeoContentAgent" | "competitorAgent" | ...
    type: { type: String, required: true }, // p.ej. "generar_contenido", "revisar_competidor"
    status: { type: String, enum: ["pendiente", "en_progreso", "completada", "fallida"], default: "pendiente" },
    input: { type: mongoose.Schema.Types.Mixed, default: {} },
    output: { type: mongoose.Schema.Types.Mixed, default: {} },
    error: { type: String, default: null },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model("GrowthTask", GrowthTaskSchema);
