import type { Prisma, Turf } from "../../../generated/prisma/client.js";
import { getPrisma } from "../../../lib/prisma.js";
import { HttpError } from "../../../shared/httpError.js";
import { localTime, minutes, shift } from "./time.js";

export type Tx = Prisma.TransactionClient;
export type Hours = Pick<Turf, "open" | "close" | "duration" | "days">;

export function checkId(id: unknown): asserts id is string {
  if (
    typeof id !== "string" ||
    !/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)
  )
    throw new HttpError(400, "Invalid turf ID.");
}

// All schedule and booking writes serialize on the same turf, including bulk changes.
export async function withTurf<T>(
  ownerId: string,
  id: string,
  run: (tx: Tx, turf: Turf, now: string) => Promise<T>,
) {
  checkId(id);

  return getPrisma().$transaction(
    async (tx) => {
      const [turf] = await tx.$queryRaw<Turf[]>`
      SELECT * FROM "Turf" WHERE id=${id}::uuid
        AND "ownerId"=${ownerId}::uuid FOR UPDATE`;
      if (!turf) throw new HttpError(404, "Turf not found.");
      return run(tx, turf, localTime());
    },
    { maxWait: 10000, timeout: 30000 },
  );
}

export function inHours(hours: Hours, key: string, duration: number) {
  const day = new Date(key.slice(0, 10)).getUTCDay();
  const start = minutes(key.slice(11));
  return (
    hours.days.includes(day) &&
    start >= minutes(hours.open) &&
    start + duration <= minutes(hours.close)
  );
}

export function checkWindow(turf: Turf, key: string, now: string) {
  if (key <= now || key.slice(0, 10) >= shift(now.slice(0, 10), turf.horizon))
    throw new HttpError(409, "Choose a future slot within the booking window.");
}

export function overlaps(
  start: number,
  duration: number,
  other: { key: string; duration: number },
) {
  const at = minutes(other.key.slice(11));
  return at < start + duration && start < at + other.duration;
}
