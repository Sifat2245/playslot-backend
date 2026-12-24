import { activity } from "../../shared/bookings/activity.js";
import { report } from "../../shared/bookings/report.js";

export async function getPayments(filters: URLSearchParams) {
  const rows = await activity();
  return report(rows, "payments", filters);
}
