import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import type { bookingRow } from "../bookings/booking-row.js";
import { minutes } from "../../owner/slots/time.js";

function displayDate(date: string) {
  return new Date(date + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function slotTime(start: string, duration: number) {
  function format(time: number) {
    const hour = Math.floor(time / 60) % 24;
    return (
      (hour % 12 || 12) +
      ":" +
      String(time % 60).padStart(2, "0") +
      (hour >= 12 ? " PM" : " AM")
    );
  }

  const from = minutes(start);
  return format(from) + " - " + format(from + duration);
}

export async function receipt(b: ReturnType<typeof bookingRow>) {
  const pdf = await PDFDocument.create();
  pdf.setTitle("PlaySlot receipt " + b.id);
  pdf.setAuthor("PlaySlot");
  const page = pdf.addPage([540, 720]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(0, 0.08, 0.16),
    lime = rgb(0.67, 0.88, 0.01),
    muted = rgb(0.32, 0.39, 0.46),
    white = rgb(1, 1, 1);
  const rule = rgb(0.85, 0.89, 0.91);
  function text(
    value: string,
    x: number,
    y: number,
    size = 12,
    font: PDFFont = regular,
    color = navy,
    width = 460,
    right = false,
  ) {
    const line = value.replace(/[^\x20-\x7e]/g, "?");
    const fitted = Math.min(size, width / font.widthOfTextAtSize(line, 1));
    page.drawText(line, {
      x: right ? x - font.widthOfTextAtSize(line, fitted) : x,
      y,
      size: fitted,
      font,
      color,
    });
  }
  function divider(y: number) {
    page.drawLine({
      start: { x: 40, y },
      end: { x: 500, y },
      thickness: 1,
      color: rule,
    });
  }

  page.drawRectangle({ x: 0, y: 554, width: 540, height: 166, color: navy });
  page.drawRectangle({ x: 0, y: 550, width: 540, height: 4, color: lime });
  const pitch = { borderColor: rgb(0.15, 0.29, 0.35), borderWidth: 1.5 };
  page.drawRectangle({ x: 339, y: 578, width: 208, height: 118, ...pitch });
  page.drawRectangle({ x: 339, y: 605, width: 32, height: 64, ...pitch });
  page.drawCircle({ x: 443, y: 637, size: 22, ...pitch });
  page.drawLine({
    start: { x: 443, y: 578 },
    end: { x: 443, y: 696 },
    color: pitch.borderColor,
    thickness: 1.5,
  });
  text("PlaySlot", 40, 665, 24, bold, lime);
  text("Payment receipt", 40, 607, 30, bold, white);
  text("Issued " + displayDate(b.paidOn), 40, 583, 12, regular, white);

  text("AMOUNT PAID", 40, 506, 10, bold, muted);
  text("BDT " + b.amount.toLocaleString("en-US"), 40, 465, 32, bold, navy, 285);
  text(
    b.payment.toUpperCase(),
    500,
    473,
    12,
    bold,
    b.payment === "Paid" ? rgb(0, 0.4, 0.28) : navy,
    150,
    true,
  );
  divider(435);
  text("BOOKING", 40, 401, 10, bold, muted);
  text(b.venue, 40, 369, 21, bold);
  text(
    displayDate(b.date) +
      "   /   " +
      slotTime(b.start, b.duration) +
      "   /   " +
      b.duration +
      " min",
    40,
    344,
    13,
  );
  text("All match times are in Dhaka time.", 40, 324, 10, regular, muted);
  divider(297);
  const rows: [string, string][] = [
    ["Booking ID", b.id],
    ["Transaction ID", b.transaction],
    ["Payment method", b.method],
    ["Payment date", displayDate(b.paidOn)],
  ];
  rows.forEach(([key, value], i) => {
    const y = 264 - i * 41;
    text(key, 40, y, 12, regular, muted);
    text(value, 500, y, 12, bold, navy, 326, true);
    divider(y - 15);
  });
  text("Keep this receipt for your records.", 40, 80, 14, bold);
  text(
    "Visit My bookings for game details and directions.",
    40,
    57,
    11,
    regular,
    muted,
  );
  page.drawRectangle({ x: 40, y: 25, width: 42, height: 4, color: lime });

  return Buffer.from(await pdf.save());
}
