import cors from "cors";
import { env } from "./config/env.js";
import cookieParser from "cookie-parser";
import express from "express";

export const app = express();

app.disable("x-powered-by");
app.use(cors({ origin: [env.frontendUrl], credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.get(["/", "/health"], (_req, res) => {
  res.json({ status: "ok", service: "playslot-backend" });
});

app.use((_req, res) => {
  res.status(404).json({ message: "Route not found" });
});

export default app;
