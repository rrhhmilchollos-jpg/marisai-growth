import mongoose from "mongoose";

const GrowthContentSchema = new mongoose.Schema(
  {
    topic: { type: String, required: true },
    type: { type: String, enum: ["comparativa", "faq", "guia", "changelog"], required: true },
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    metaDescription: { type: String, default: "" },
    // Markdown completo, ya listo para publicarse como página de blog.
    bodyMarkdown: { type: String, required: true },
    // Datos estructurados sugeridos (Schema.org) en formato JSON-LD, como texto.
    schemaJsonLd: { type: String, default: "" },

    status: {
      type: String,
      enum: ["borrador", "aprobado", "rechazado", "publicado"],
      default: "borrador",
    },
    reviewNote: { type: String, default: "" }, // por si Maria deja un comentario al rechazar

    // Se rellena si se llega a abrir un Pull Request para publicarlo.
    githubPrUrl: { type: String, default: null },
    githubBranch: { type: String, default: null },

    generatedByModel: { type: String, default: "" },
    costUsdEstimate: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model("GrowthContent", GrowthContentSchema);
