import { expireHolds } from "../../../middleware/expireHolds.js";
import { Router } from "express";
import * as controller from "./turfs.controller.js";

export const publicTurfs = Router();

publicTurfs.get("/", expireHolds, controller.getTurfs);
publicTurfs.get("/images/:id.webp", controller.getImage);
publicTurfs.get("/:slug", expireHolds, controller.getTurf);
