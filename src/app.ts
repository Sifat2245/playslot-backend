import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { apiRouter } from "./routes/index.js";

export const app = express();

app.disable("x-powered-by");

if (process.env.VERCEL === "1") app.set("trust proxy", 1);

app.use(cors({ origin: [env.frontendUrl], credentials: true }));
app.use(cookieParser());

app.get(["/", "/health"], (_req, res) => {
  res.json({ status: "ok", service: "playslot-backend" });
});

app.use("/api/v1", apiRouter);

app.use((_req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use(errorHandler);

export default app;
