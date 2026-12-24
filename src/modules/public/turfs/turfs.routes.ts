import { Router } from "express";
import * as controller from "./turfs.controller.js";

export const publicTurfs = Router();

publicTurfs.get("/", controller.getTurfs);
publicTurfs.get("/images/:id.webp", controller.getImage);
publicTurfs.get("/:slug", controller.getTurf);
