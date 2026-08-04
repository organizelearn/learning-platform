// Prisma 7 no longer auto-loads .env — the import below is required.
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  // The CLI wants a direct (unpooled) connection. Locally DIRECT_URL and
  // DATABASE_URL are the same; on Neon they differ.
  datasource: {
    url: env("DIRECT_URL"),
  },
});
