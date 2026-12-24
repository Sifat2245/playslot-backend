import { type Data, volume } from "../../shared/bookings/activity.js";
import { shift } from "../../owner/slots/time.js";
import { statuses } from "../../shared/bookings/report.js";

function shortDate(date: string) {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function analytics({ bookings, payments }: Data, today: string) {
  function series(mode: string): [string, number][] {
    const monthly = mode === "Monthly",
      step = mode === "Weekly" ? 7 : 1;

    const count = monthly ? 6 : step === 7 ? 8 : 14;

    const boundary = (i: number) => {
      if (!monthly) return shift(today, 1 + (i - count) * step);

      const d = new Date(today.slice(0, 7) + "-01");
      d.setUTCMonth(d.getUTCMonth() + i - count + 1);

      return d.toISOString().slice(0, 10);
    };

    return Array.from({ length: count }, (_, i) => {
      const from = boundary(i),
        to = boundary(i + 1);

      const inside = (day: string) => day >= from && day < to;

      return [
        monthly ? shortDate(from).split(" ").at(-1)! : shortDate(from),
        volume(payments.filter((b) => inside(b.paidOn))),
      ];
    });
  }

  return {
    metrics: {
      "Total bookings": bookings.length,
      "Total payment volume": volume(payments),
      "Pending bookings": bookings.filter((b) => b.status === "Pending").length,
    },
    charts: {
      Daily: series("Daily"),
      Weekly: series("Weekly"),
      Monthly: series("Monthly"),
      status: statuses.map((s) => [
        s,
        bookings.filter((b) => b.status === s).length,
      ]),
      sports: [...new Set(bookings.map((b) => b.sport))]
        .map((s): [string, number] => [
          s,
          bookings.filter((b) => b.sport === s).length,
        ])
        .sort((a, b) => b[1] - a[1]),
    },
    bookings: bookings.slice(0, 5),
    payments: payments.slice(0, 5),
  };
}
