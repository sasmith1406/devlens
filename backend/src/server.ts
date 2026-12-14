
import express from "express";
import cors from "cors";
import repositoryRoutes from "./routes/repositoryRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";

const app = express();

const PORT = 5000;

// Allow requests from our local Next.js frontend
app.use(
  cors({
    origin: "http://localhost:3000",
  })
);

// Parse incoming JSON request bodies
app.use(express.json({ limit: "2mb" }));

// Register repository API routes
app.use("/api/repositories", repositoryRoutes);
app.use("/api/ai", aiRoutes);

app.get("/", (_req, res) => {
  res.json({
    message: "DevLens backend is running",
  });
});

app.listen(PORT, () => {
  console.log(`DevLens backend running on http://localhost:${PORT}`);
});
