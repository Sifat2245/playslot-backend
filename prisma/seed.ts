import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import argon2 from "argon2";
import { getPrisma, disconnectDatabase } from "../src/lib/prisma.js";

const accounts = [
  { name: "Sifat Ahmed", email: "admin@playslot.example", role: "ADMIN" },
  { name: "Arif Hasan", email: "player@playslot.example", role: "PLAYER" },
  { name: "Tanvir Ahmed", email: "owner@playslot.example", role: "OWNER" },
] as const;

const turfs = [
  {
    name: "Turf Arena A1",
    slug: "turf-arena-a1",
    area: "Mirpur",
    address: "Section 10, Mirpur, Dhaka",
    price: 1200,
    description: "Floodlit artificial football pitch for five-a-side games.",
    amenities: ["Floodlights", "Changing rooms", "Parking"],
  },
  {
    name: "Stadium Court B3",
    slug: "stadium-court-b3",
    players: 14,
    lengthM: 56,
    widthM: 36,
    surface: "Hybrid grass",
    area: "Banani",
    address: "Road 11, Banani, Dhaka",
    price: 1800,
    description: "Outdoor seven-a-side football court with hybrid grass.",
    amenities: ["Floodlights", "Showers", "Drinking water"],
  },
];

async function seed() {
  const db = getPrisma();
  const file = new URL("../../users.md", import.meta.url);
  const existing = await db.user.findMany({
    where: { email: { in: accounts.map((u) => u.email) } },
    select: { id: true, email: true, role: true },
  });

  if (
    existing.length &&
    !accounts.every((a) =>
      existing.some((u) => u.email === a.email && u.role === a.role),
    )
  ) {
    throw Error("Seed email conflict. No accounts were changed.");
  }

  const users: ((typeof accounts)[number] & { passwordHash: string })[] = [];
  const lines = [
    "# PlaySlot logins",
    "",
    "Keep this file private. Change the passwords after signing in.",
    "",
    "| Role | Email | Password |",
    "| --- | --- | --- |",
  ];

  if (!existing.length) {
    for (const account of accounts) {
      const password = randomBytes(21).toString("base64url");
      const passwordHash = await argon2.hash(password, {
        type: argon2.argon2id,
      });
      users.push({ ...account, passwordHash });
      lines.push(`| ${account.role} | ${account.email} | \`${password}\` |`);
    }
  }

  await db.$transaction(
    async (tx) => {
      if (users.length) await tx.user.createMany({ data: users });

      const owner = await tx.user.findUniqueOrThrow({
        where: { email: accounts[2].email, role: "OWNER" },
        select: { id: true },
      });

      for (const turf of turfs) {
        const saved = await tx.turf.upsert({
          where: { slug: turf.slug },
          update: {},
          create: {
            ...turf,
            ownerId: owner.id,
            city: "Dhaka",
            sport: "Football",
            open: "06:00",
            close: "23:00",
            photos: [`/turfs/${turf.slug}.jpg`],
            status: "ACTIVE",
          },
          select: { ownerId: true },
        });

        if (saved.ownerId !== owner.id)
          throw Error("Turf slug already in use.");
      }

      if (users.length) {
        await writeFile(file, lines.join("\n") + "\n", {
          flag: "wx",
          mode: 0o600,
        });
      }
    },
    { timeout: 30000 },
  );
}

try {
  await seed();
} finally {
  await disconnectDatabase();
}
