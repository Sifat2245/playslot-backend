import type { Prisma } from "../../generated/prisma/client.js";
import { HttpError } from "../../shared/httpError.js";

export const roles = {
  Player: "PLAYER",
  "Turf Owner": "OWNER",
  Admin: "ADMIN",
} as const;

export function updateId(id: unknown, body: unknown) {
  const uuid = /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

  if (typeof id !== "string" || !uuid.test(id) || !body)
    throw new HttpError(400, "Invalid update.");

  return id;
}

export function userChanges(body: Record<string, unknown>) {
  const { action, role, reason, notes = "" } = body;
  let data: Prisma.UserUpdateInput;

  if (action === "block") {
    if (
      typeof reason !== "string" ||
      !reason.trim() ||
      reason.length > 160 ||
      typeof notes !== "string" ||
      notes.length > 600
    ) {
      throw new HttpError(400, "Enter a blocking reason and check the notes.");
    }

    data = {
      status: "BLOCKED",
      blockReason: reason.trim(),
      blockNotes: notes.trim(),
    };
  } else if (action === "unblock") {
    data = { status: "ACTIVE", blockReason: null, blockNotes: null };
  } else if (
    action === "role" &&
    typeof role === "string" &&
    Object.hasOwn(roles, role)
  ) {
    data = { role: roles[role as keyof typeof roles] };
  } else {
    throw new HttpError(400, "Invalid account action.");
  }

  return data;
}

export function turfChanges(action: unknown) {
  switch (action) {
    case "activate":
      return { from: ["DRAFT", "INACTIVE"], to: "ACTIVE" } as const;
    case "deactivate":
      return { from: ["ACTIVE"], to: "INACTIVE" } as const;
    case "suspend":
      return { from: ["ACTIVE"], to: "SUSPENDED" } as const;
    case "restore":
      return { from: ["SUSPENDED"], to: "ACTIVE" } as const;
    default:
      throw new HttpError(400, "Invalid turf action.");
  }
}
