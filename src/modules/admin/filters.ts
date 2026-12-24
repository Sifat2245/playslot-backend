import type { Role, TurfStatus } from "../../generated/prisma/client.js";
export const size = 8;

export type Query = Record<string, unknown>;

export function pageInfo(total: number, value: unknown) {
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(value)) || 1));

  return { total, page, pages };
}

export function label(
  options: Record<string, string>,
  value: Role | TurfStatus,
) {
  return Object.keys(options).find((key) => options[key] === value);
}

export function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function option<T extends string>(
  options: Record<string, T>,
  key: unknown,
) {
  return Object.hasOwn(options, text(key)) ? options[text(key)] : undefined;
}
