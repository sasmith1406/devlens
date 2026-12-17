import "dotenv/config";
import express from "express";
import cors from "cors";
import repositoryRoutes from "./routes/repositoryRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";

const app = express();

const PORT = Number(process.env.PORT) || 5000;
const FRONTEND_URL =
  process.env.FRONTEND_URL || "http://localhost:3000";

app.use(
  cors({
    origin: FRONTEND_URL,
  })
);

app.use(express.json({ limit: "2mb" }));

app.use("/api/repositories", repositoryRoutes);
app.use("/api/ai", aiRoutes);

app.get("/", (_req, res) => {
  res.json({
    message: "DevLens backend is running",
  });
});

app.listen(PORT, () => {
  console.log(`DevLens backend running on port ${PORT}`);
});
