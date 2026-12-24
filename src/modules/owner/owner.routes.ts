import { downloadReceipt } from "../shared/payments/downloads.controller.js";
import * as payments from "./payments/payments.controller.js";
import * as bookings from "./bookings/bookings.controller.js";
import { slotRoutes } from "./slots/slots.routes.js";
import { json, Router } from "express";
import * as overview from "./overview/overview.controller.js";
import * as turfs from "./turfs/turfs.controller.js";

export const ownerRoutes = Router();
const turfBody = json({ limit: "4mb" });

ownerRoutes.get("/overview", overview.getOverview);
ownerRoutes.get("/turfs", turfs.getMyTurfs);
ownerRoutes.get("/turfs/:id", turfs.getTurf);
ownerRoutes.post("/turfs", turfBody, turfs.createTurf);
ownerRoutes.patch("/turfs/:id", turfBody, turfs.editTurf);
ownerRoutes.post("/turfs/:id/deactivation", turfs.requestDeactivation);
ownerRoutes.delete("/turfs/:id", turfs.deleteTurf);
ownerRoutes.use("/turfs/:id/slots", slotRoutes);

ownerRoutes.get("/bookings", bookings.getBookings);
ownerRoutes.post("/bookings", json(), bookings.bookForPlayer);
ownerRoutes.patch("/bookings/:id", json(), bookings.updateBooking);
ownerRoutes.get("/activity", overview.getActivity);

ownerRoutes.get("/payments", payments.list);
ownerRoutes.get("/payments/:transaction/receipt", downloadReceipt);
