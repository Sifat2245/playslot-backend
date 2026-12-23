import { HttpError } from "../../shared/httpError.js";

export function credentials(input: unknown) {
  if (!input || typeof input !== "object") {
    throw new HttpError(400, "Expected login details.");
  }

  const body = input as Record<string, unknown>;

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, "Enter a valid email address.");
  }

  const password = body.password;

  if (
    typeof password !== "string" ||
    !password.trim() ||
    password.length > 128
  ) {
    throw new HttpError(400, "Enter a password of up to 128 characters.");
  }

  return { email, password };
}

export function registration(input: unknown) {
  const { email, password } = credentials(input);

  const body = input as Record<string, unknown>;
  const name = typeof body.name === "string" ? body.name.trim() : "";

  if (!name || name.length > 100) {
    throw new HttpError(400, "Enter your full name.");
  }

  if (password.length < 8) {
    throw new HttpError(400, "Use at least 8 characters.");
  }

  if (body.confirmPassword !== undefined && body.confirmPassword !== password) {
    throw new HttpError(400, "Passwords do not match.");
  }

  const role = typeof body.role === "string" ? body.role.toUpperCase() : "";

  if (role !== "PLAYER" && role !== "OWNER") {
    throw new HttpError(400, "Choose Player or Turf Owner.");
  }

  const phone = body.phone === undefined ? undefined : phoneNumber(body.phone);

  return { name, email, phone, password, role } as const;
}

export function phoneNumber(value: unknown) {
  const phone = typeof value === "string" ? value.trim() : "";

  if (
    !/^\+?[0-9 ()-]{7,24}$/.test(phone) ||
    !/^\d{7,15}$/.test(phone.replace(/\D/g, ""))
  ) {
    throw new HttpError(400, "Enter a valid phone number.");
  }

  return phone;
}
