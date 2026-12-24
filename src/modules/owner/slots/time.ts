import { HttpError } from "../../../shared/httpError.js";

const dhaka = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Dhaka",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export const localTime = (date = new Date()) =>
  dhaka.format(date).replace(" ", "T");
export const minutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
export const shift = (day: string, n: number) =>
  new Date(Date.parse(day + "T00:00:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);

export function validDate(value: unknown) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    shift(value, 0) !== value
  )
    throw new HttpError(400, "Choose a valid date.");
  return value;
}

export function slotKey(value: unknown) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(value)
  )
    throw new HttpError(400, "Choose a valid slot.");
  validDate(value.slice(0, 10));
  return value;
}

export function priceFor(rate: number, duration: number) {
  return Math.max(1, Math.round((rate * duration) / 60));
}
