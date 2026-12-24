import type { Turf } from "../../../generated/prisma/client.js";
import { getPrisma } from "../../../lib/prisma.js";
export async function getOverview(ownerId: string) {
  const groups = await getPrisma().turf.groupBy({
    by: ["status"],
    where: { ownerId },
    _count: true,
  });

  const count = (status: Turf["status"]) =>
    groups.find((row) => row.status === status)?._count ?? 0;

  return {
    total: groups.reduce((sum, row) => sum + row._count, 0),
    active: count("ACTIVE"),
    pending: count("DRAFT"),
    suspended: count("SUSPENDED"),
    inactive: count("INACTIVE"),
  };
}
export { getActivity } from "./activity.service.js";
