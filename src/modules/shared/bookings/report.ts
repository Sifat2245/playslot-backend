import { type Data, type Activity, sum, volume } from "./activity.js";

export const statuses = [
  "Pending",
  "Approved",
  "Completed",
  "Cancelled",
  "Rejected",
];

const payments = ["Paid", "Processing", "Failed", "Refund pending", "Refunded"];
const unique = (items: string[]) => [...new Set(items)].sort();

export function report(
  data: Data,
  view: "bookings" | "payments",
  p: URLSearchParams,
  ownerPayments = false,
) {
  const { bookings, payments: transactions } = data;
  const sort = p.get("sort");
  const q = p.get("q")?.trim().toLowerCase().replace(/^#/, "") || "";

  const search = (...parts: string[]) =>
    parts.join(" ").toLowerCase().includes(q);

  const match = (key: string, s: string) => !p.get(key) || p.get(key) === s;

  const range = (s: string) =>
    s >= (p.get("from") || "") && s <= (p.get("to") || "9999-12-31");

  let items: Activity[],
    metrics: Record<string, number>,
    options: Record<string, string[]>;

  if (view === "bookings") {
    metrics = {
      "Total bookings": bookings.length,
      ...Object.fromEntries(
        statuses.map((s) => [s, bookings.filter((b) => b.status === s).length]),
      ),
    };
    options = {
      status: statuses,
      payment: ["Unpaid", ...payments],
      sport: unique(bookings.map((b) => b.sport)),
    };
    items = bookings.filter(
      (b) =>
        match("turf", b.turfId) &&
        match("status", b.status) &&
        match("payment", b.payment) &&
        match("sport", b.sport) &&
        range(b.date) &&
        search(b.id, b.venue, b.player.name),
    );
  } else {
    const by = (s: string) => transactions.filter((b) => b.payment === s);

    const gross = volume(transactions),
      refunded = sum(by("Refunded"));
    metrics = ownerPayments
      ? {
          "Total earnings": gross,
          "Successful payments": by("Paid").length,
          "Pending payments": by("Unpaid").length + by("Processing").length,
          "Total refunded": refunded,
          "Pending refunds": by("Refund pending").length,
          "Net earnings": gross - refunded,
        }
      : {
          "Total payment volume": gross,
          "Successful payments": by("Paid").length,
          "Failed payments": by("Failed").length,
          "Total refunded": refunded,
          "Pending refunds": by("Refund pending").length,
          "Net payment volume": gross - refunded,
        };
    options = {
      ...(ownerPayments
        ? {
            payment: ["Unpaid", ...payments],
            turf: unique(transactions.map((b) => b.venue)),
            method: ["Stripe", "Cash", "Offline"],
          }
        : {
            payment: payments,
            owner: unique(transactions.map((b) => b.owner.name)),
          }),
      sort: ["Latest first", "Highest amount", "Lowest amount"],
    };
    items = transactions
      .filter(
        (b) =>
          (ownerPayments
            ? match("turf", b.venue) && match("method", b.method)
            : match("owner", b.owner.name)) &&
          match("payment", b.payment) &&
          range(b.paidOn || b.created.slice(0, 10)) &&
          search(b.transaction, b.id, b.player.name, b.venue),
      )
      .sort((a, b) =>
        sort === "Lowest amount"
          ? a.amount - b.amount
          : sort === "Highest amount"
            ? b.amount - a.amount
            : 0,
      );
  }

  const total = items.length,
    pages = Math.max(1, Math.ceil(total / 8)),
    page = Math.min(pages, Math.max(1, Math.floor(Number(p.get("page"))) || 1));

  return {
    metrics,
    options,
    current: "",
    total,
    page,
    pages,
    items:
      view === "payments" && p.get("export") === "csv"
        ? items
        : items.slice((page - 1) * 8, page * 8),
  };
}
