import { HttpError } from "../../../shared/httpError.js";
import { cities, facilities, sports, surfaces } from "./turfs.options.js";

function minutes(time: string) {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

function text(value: unknown, max = 150) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    throw new HttpError(
      400,
      "Check the required text fields and their lengths.",
    );

  return value.trim();
}

function positive(value: unknown, max: number, whole = true) {
  if (
    typeof value !== "number" ||
    !(value > 0 && value <= max) ||
    (whole && !Number.isInteger(value))
  )
    throw new HttpError(
      400,
      "Enter a positive " +
        (whole ? "whole " : "") +
        "number up to " +
        max +
        ".",
    );

  return value;
}

function choice<T extends string>(value: unknown, options: readonly T[]) {
  const match = options.find((option) => option === value);

  if (!match) throw new HttpError(400, "Choose one of the available options.");

  return match;
}

const isTime = (value: unknown): value is string =>
  typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export function parseHours({
  open,
  close,
  duration,
  days,
}: Record<string, unknown>) {
  if (!isTime(open) || !isTime(close) || close <= open)
    throw new HttpError(400, "Closing time must be later than opening time.");

  if (
    typeof duration !== "number" ||
    !Number.isInteger(duration) ||
    duration < 1
  )
    throw new HttpError(400, "Enter a duration in whole minutes.");

  if (duration > minutes(close) - minutes(open))
    throw new HttpError(
      400,
      "The slot duration must fit between opening and closing.",
    );

  if (
    !Array.isArray(days) ||
    !days.length ||
    days.length > 7 ||
    days.some((day) => !Number.isInteger(day) || day < 0 || day > 6)
  )
    throw new HttpError(400, "Choose at least one operating day.");

  return { open, close, duration, days: [...new Set<number>(days)] };
}

export function parseVenue(value: unknown) {
  if (!value || typeof value !== "object")
    throw new HttpError(400, "Missing turf details.");

  const fields = value as Record<string, unknown>;
  const { map = "", photos, amenities = [] } = fields;

  if (
    typeof map !== "string" ||
    map.length > 500 ||
    (map && (!URL.canParse(map) || !/^https?:\/\//i.test(map)))
  )
    throw new HttpError(400, "Enter a valid map URL.");

  const phone = text(fields.phone);

  if (
    !/^\+?[\d ()-]{7,25}$/.test(phone) ||
    !/^\d{7,15}$/.test(phone.replace(/\D/g, ""))
  )
    throw new HttpError(400, "Enter a valid contact number.");

  if (
    !Array.isArray(photos) ||
    !photos.length ||
    photos.length > 8 ||
    photos.some((p) => typeof p !== "string" || p.length > 1500000)
  )
    throw new HttpError(
      400,
      "Upload a cover image and up to seven additional photos.",
    );

  if (!Array.isArray(amenities) || amenities.length > facilities.length)
    throw new HttpError(400, "Check the facilities list.");

  // Only copy owner-editable fields. Approval and identity belong to the server.
  return {
    ...parseHours(fields),
    name: text(fields.name, 70),
    sport: choice(fields.sport, sports),
    description: text(fields.description, 2000),
    kind: choice(fields.kind, ["Indoor", "Outdoor"]),
    surface: choice(fields.surface, surfaces),
    players: positive(fields.players, 100),
    lengthM: positive(fields.lengthM, 500, false),
    widthM: positive(fields.widthM, 500, false),
    city: choice(fields.city, cities),
    area: text(fields.area),
    address: text(fields.address, 350),
    map,
    phone,
    price: positive(fields.price, 1000000),
    horizon: positive(fields.horizon, 90),
    photos: photos as string[],
    amenities: amenities.map((item) => choice(item, facilities)),
  };
}
