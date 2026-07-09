import "../polyfills.js";
import "dotenv/config";
import { connectDB } from "../db.js";
import { runCompetitorAgent } from "../services/agents/competitorAgent.js";

connectDB()
  .then(() => runCompetitorAgent())
  .then((results) => {
    console.log(JSON.stringify(results, null, 2));
    process.exit(0);
  })
  .catch((err) => {
    console.error("Error:", err.message);
    process.exit(1);
  });
