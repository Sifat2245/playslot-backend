import type { Prisma, Role } from "../../generated/prisma/client.js";
import { HttpError } from "../../shared/httpError.js";
import { phoneNumber } from "./auth.input.js";
import { profileImage } from "./profile.image.js";

const sports = new Set([
  "Football",
  "Cricket",
  "Badminton",
  "Basketball",
  "Tennis",
  "Futsal",
  "Volleyball",
]);

function text(value: unknown, max: number, label: string) {
  if (typeof value !== "string" || value.trim().length > max) {
    throw new HttpError(400, `Invalid ${label}.`);
  }

  return value.trim();
}

export async function profileChanges(input: unknown, role: Role) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new HttpError(400, "Expected profile details.");
  }

  const body = input as Record<string, unknown>;
  const fields = Object.keys(body);
  const allowed = ["name", "phone", "address", "avatar"];

  if (role === "PLAYER") allowed.push("sports");

  if (role === "OWNER") {
    allowed.push("business", "businessPhone", "businessAddress", "logo");
  }

  if (!fields.length || fields.some((field) => !allowed.includes(field))) {
    throw new HttpError(400, "Provide only editable profile fields.");
  }

  const data: Prisma.UserUpdateInput = {};

  if ("name" in body) {
    data.name = text(body.name, 100, "name");

    if (!data.name) throw new HttpError(400, "Enter your full name.");
  }

  if ("phone" in body)
    data.phone = body.phone === "" ? null : phoneNumber(body.phone);
  if ("address" in body)
    data.address = text(body.address, 160, "address") || null;

  if ("sports" in body) {
    const choices = body.sports;

    if (
      !Array.isArray(choices) ||
      choices.length > sports.size ||
      choices.some((item) => !sports.has(item))
    ) {
      throw new HttpError(400, "Select valid sports.");
    }

    data.sports = [...new Set<string>(choices)];
  }

  if ("business" in body)
    data.business = text(body.business, 90, "business name") || null;
  if ("businessPhone" in body)
    data.businessPhone =
      body.businessPhone === "" ? null : phoneNumber(body.businessPhone);
  if ("businessAddress" in body)
    data.businessAddress =
      text(body.businessAddress, 180, "business address") || null;

  const images: Prisma.ProfileImageCreateWithoutUserInput[] = [];

  if ("avatar" in body)
    images.push({ kind: "AVATAR", data: await profileImage(body.avatar) });
  if ("logo" in body)
    images.push({ kind: "LOGO", data: await profileImage(body.logo) });

  if (images.length) {
    data.images = {
      deleteMany: { kind: { in: images.map((image) => image.kind) } },
      create: images,
    };
  }

  return data;
}
