import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:net";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const freePort = () =>
  new Promise<number>((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });

// An in-memory Postgres with every migration applied, on a free loopback port.
export async function startDatabase() {
  const db = await PGlite.create({ extensions: { unaccent, pg_trgm } });
  const dir = "prisma/migrations";
  for (const name of readdirSync(dir).sort())
    if (!name.endsWith(".toml"))
      await db.exec(readFileSync(`${dir}/${name}/migration.sql`, "utf8"));
  const port = await freePort();
  await new PGLiteSocketServer({
    db,
    port,
    host: "127.0.0.1",
    maxConnections: 50,
  }).start();
  return `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?sslmode=disable`;
}
