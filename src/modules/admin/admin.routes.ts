import { downloadReceipt } from "../shared/payments/downloads.controller.js";
import * as payments from "./payments/payments.controller.js";
import * as bookings from "./bookings/bookings.controller.js";
import { json, Router } from "express";
import * as overview from "./overview/overview.controller.js";
import * as turfs from "./turfs/turfs.controller.js";
import * as users from "./users/users.controller.js";

export const adminRoutes = Router();

adminRoutes.get("/overview", overview.getOverview);

adminRoutes.get("/users", users.getAllUsers);
adminRoutes.patch("/users/:id", json(), users.updateUser);

adminRoutes.get("/turfs", turfs.getAllTurfs);
adminRoutes.patch("/turfs/:id", json(), turfs.updateTurf);

adminRoutes.get("/bookings", bookings.list);

adminRoutes.get("/payments", payments.list);
adminRoutes.get("/payments/:transaction/receipt", downloadReceipt);
