import mongoose from "mongoose";

const CompetitorSnapshotSchema = new mongoose.Schema(
  {
    competitor: { type: String, required: true, index: true }, // "Lovable", "Bolt.new", ...
    url: { type: String, required: true },
    // Texto plano extraído de la página (precios/features) en el momento del snapshot.
    contentText: { type: String, required: true },
    contentHash: { type: String, required: true }, // para detectar cambios rápido sin comparar todo el texto
    capturedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model("CompetitorSnapshot", CompetitorSnapshotSchema);
