import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { env } from "../config/env.js";
import { HttpError } from "../shared/httpError.js";

let client: PrismaClient | undefined;

export function getPrisma() {
  if (!env.databaseUrl) throw new HttpError(503, "Database is not configured.");

  client ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.databaseUrl }),
  });

  return client;
}

export async function disconnectDatabase() {
  await client?.$disconnect();
}
