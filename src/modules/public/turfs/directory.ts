import { Prisma } from "../../../generated/prisma/client.js";
import { getPrisma } from "../../../lib/prisma.js";
import { HttpError } from "../../../shared/httpError.js";
import { withTurf } from "../../owner/slots/calendar.js";
import { rollWindow } from "../../owner/slots/generate.js";
import { localTime } from "../../owner/slots/time.js";

export const visible = {
  status: "ACTIVE",
  owner: { role: "OWNER", status: "ACTIVE" },
} as const;

const publicVenues = Prisma.sql`
  FROM "Turf" t JOIN "User" u ON u.id = t."ownerId"
  WHERE t.status = 'ACTIVE' AND u.role = 'OWNER' AND u.status = 'ACTIVE'
`;

// Refresh only stale calendars before counting available venues across all pages.
export async function refreshCalendars(now: string) {
  const stale = await getPrisma().$queryRaw<{ id: string; ownerId: string }[]>`
    SELECT t.id, t."ownerId" ${publicVenues}
    AND t."generatedThrough" IS DISTINCT FROM
      to_char(${now.slice(0, 10)}::date + t.horizon, 'YYYY-MM-DD')
  `;
  for (const turf of stale) await withTurf(turf.ownerId, turf.id, rollWindow);
}

export function getAreas() {
  return getPrisma().turf.groupBy({
    by: ["area"],
    where: visible,
    orderBy: { area: "asc" },
  });
}

type FilterOptions = {
  areas: string[];
  surfaces: string[];
  sizes: number[];
  amenities: string[];
  times: string[];
  maxPrice: number;
};

export async function getFilters() {
  const now = localTime();
  await refreshCalendars(now);

  const [options] = await getPrisma().$queryRaw<FilterOptions[]>`
    WITH venues AS (
      SELECT t.id, t.area, t.surface, t.players, t.amenities, t.price, t."generatedThrough"
      ${publicVenues}
    )
    SELECT
      ARRAY(SELECT DISTINCT area FROM venues ORDER BY area) AS areas,
      ARRAY(SELECT DISTINCT surface FROM venues ORDER BY surface) AS surfaces,
      ARRAY(SELECT DISTINCT players FROM venues ORDER BY players) AS sizes,
      ARRAY(SELECT DISTINCT unnest(amenities) FROM venues ORDER BY 1) AS amenities,
      COALESCE((SELECT max(price) FROM venues), 0) AS "maxPrice",
      ARRAY(
        SELECT DISTINCT right(s.key, 5)
        FROM "Slot" s JOIN venues v ON s."turfId" = v.id
        WHERE s.key > ${now} AND s.key < v."generatedThrough" AND s.reason IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM "Booking" b WHERE b."turfId" = v.id AND b."slotKey" = s.key
          )
        ORDER BY 1
      ) AS times
  `;
  return options;
}

export function directoryQuery(query: Record<string, unknown>, now: string) {
  const text = (key: string) => {
    const value = query[key];
    if (value === undefined) return "";
    if (
      typeof value !== "string" ||
      value.length > 1000 ||
      value.includes("\0")
    )
      throw new HttpError(400, "Invalid turf filter.");
    return value.trim();
  };
  const list = (key: string) => text(key).split(",").filter(Boolean);

  const q = text("q");
  const area = text("area");
  const sizes = list("size").map(Number);
  const surfaces = list("surface");
  const amenities = list("amenities");
  const max = text("max");
  const time = text("time");
  const sort = text("sort");
  const page = Number(text("page"));
  const limit = Number(text("limit"));

  if (sizes.some((n) => !Number.isInteger(n) || n < 1 || n > 100))
    throw new HttpError(400, "Invalid team size.");
  if (max && !/^\d{1,9}$/.test(max))
    throw new HttpError(400, "Invalid maximum price.");
  if (time && time !== "open" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
    throw new HttpError(400, "Invalid slot time.");

  const where: Prisma.TurfWhereInput = { ...visible };
  if (q) {
    const search = {
      contains: q.replace(/[\\%_]/g, "\\$&"),
      mode: "insensitive" as const,
    };
    where.OR = [{ name: search }, { area: search }];
  }
  if (area) where.area = area;
  if (sizes.length) where.players = { in: sizes };
  if (surfaces.length) where.surface = { in: surfaces };
  if (amenities.length) where.amenities = { hasEvery: amenities };
  if (max) where.price = { lte: Number(max) };

  const available: Prisma.SlotWhereInput = {
    key: { gt: now, ...(time && time !== "open" && { endsWith: "T" + time }) },
    reason: null,
    booking: null,
  };
  if (time) where.slots = { some: available };

  const orderBy: Prisma.TurfOrderByWithRelationInput[] = [];
  if (sort === "low" || sort === "high")
    orderBy.push({ price: sort === "low" ? "asc" : "desc" });
  orderBy.push({ createdAt: "desc" }, { id: "asc" });

  return {
    where,
    orderBy,
    available,
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    limit: [2, 3, 6, 9, 12].includes(limit) ? limit : 6,
  };
}
