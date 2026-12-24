import { activity } from "../../shared/bookings/activity.js";
import { report } from "../../shared/bookings/report.js";

export async function getBookings(filters: URLSearchParams) {
  const rows = await activity();
  return report(rows, "bookings", filters);
}
