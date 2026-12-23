import { app } from "./app.js";
import { env } from "./config/env.js";
import { disconnectDatabase } from "./lib/prisma.js";

const server = app.listen(env.port, (error) => {
  if (error) throw error;

  console.log(
    `PlaySlot API listening on port ${env.port} (public URL ${env.backendUrl})`,
  );
});

function shutdown() {
  server.close(async () => {
    await disconnectDatabase();
  });
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
