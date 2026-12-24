import { Router, json } from "express";
import * as controller from "./slots.controller.js";

export const slotRoutes = Router({ mergeParams: true });
slotRoutes.use(json({ limit: "256kb" }));
slotRoutes.get("/", controller.getSlots);
slotRoutes.post("/", controller.createSlot);
slotRoutes.patch("/", controller.editSlot);
slotRoutes.delete("/", controller.deleteSlot);
slotRoutes.post("/generate", controller.generateSlots);
slotRoutes.post("/block", controller.blockSlots);
slotRoutes.post("/unblock", controller.unblockSlot);
