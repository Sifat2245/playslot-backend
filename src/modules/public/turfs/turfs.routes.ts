import { expireHolds } from "../../../middleware/expireHolds.js";
import { Router } from "express";
import * as controller from "./turfs.controller.js";

export const publicTurfs = Router();

publicTurfs.get("/", expireHolds, controller.getTurfs);
publicTurfs.get("/options/areas", controller.getAreas);
publicTurfs.get("/options/filters", expireHolds, controller.getFilters);
publicTurfs.get("/images/:id.webp", controller.getImage);
publicTurfs.get("/:slug", expireHolds, controller.getTurf);
