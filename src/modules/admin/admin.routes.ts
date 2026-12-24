import { json, Router } from "express";
import * as controller from "./admin.controller.js";

export const adminRoutes = Router();

adminRoutes.get("/overview", controller.getOverview);

adminRoutes.get("/users", controller.getAllUsers);
adminRoutes.patch("/users/:id", json(), controller.updateUser);

adminRoutes.get("/turfs", controller.getAllTurfs);
adminRoutes.patch("/turfs/:id", json(), controller.updateTurf);
