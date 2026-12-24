import type { Booking } from "../../../generated/prisma/client.js";
import { localTime } from "../../owner/slots/time.js";

function label(value: string) {
  return value[0]! + value.slice(1).toLowerCase().replace("_", " ");
}

export function bookingRow(b: Booking) {
  return {
    id: b.id,
    turfId: b.turfId,
    venue: b.venue,
    sport: b.sport,
    player: { name: b.name, phone: b.phone },
    direct: !b.playerId,
    date: b.key.slice(0, 10),
    start: b.key.slice(11),
    duration: b.duration,
    amount: b.amount,
    status: label(b.status),
    reason: b.reason ?? undefined,
    payment: label(b.payment),
    method: b.method ?? "",
    intent: b.paymentIntentId ?? undefined,
    transaction: b.paymentIntentId ?? (b.paidAt ? "OFF-" + b.id : ""),
    created: localTime(b.createdAt).slice(0, 10),
    createdAt: localTime(b.createdAt),
    updated: localTime(b.updatedAt),
    paidOn: b.paidAt ? localTime(b.paidAt).slice(0, 10) : "",
  };
}
