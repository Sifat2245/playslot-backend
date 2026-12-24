import { Router, json } from "express";
import * as controller from "./bookings.controller.js";

export const playerBookings = Router();

playerBookings.get("/hold", controller.activeHold);
playerBookings.post("/", json(), controller.createBooking);
playerBookings.delete("/:id/hold", controller.releaseHold);
playerBookings.get("/", controller.list);
