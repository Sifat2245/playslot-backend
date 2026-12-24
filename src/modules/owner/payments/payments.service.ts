import { activity } from "../../shared/bookings/activity.js";
import { report } from "../../shared/bookings/report.js";

export async function getPayments(ownerId: string, filters: URLSearchParams) {
  const rows = await activity(ownerId);
  return report(rows, "payments", filters, true);
}
