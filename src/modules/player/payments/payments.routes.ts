import { Router } from "express";
import * as controller from "./payments.controller.js";

export const playerPayments = Router();
playerPayments.post("/:id/checkout", controller.checkout);
playerPayments.get("/:id", controller.status);
playerPayments.get("/", controller.list);
playerPayments.get("/:transaction/receipt", controller.receipt);
