import cors from "cors";
import express, { Application, Request, Response } from "express";

const app: Application = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Health check
app.get("/api/health", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "KrishiHaat server is running",
  });
});

export default app;
