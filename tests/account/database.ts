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

// PGlite is one session shared by every connection, and the socket server queues single messages.
// A statement that arrives in two packets could then have its Bind land after another connection's
// Parse (error 08P01). Reporting "in transaction" until Sync makes the server finish it first.
function oneAtATime(db: PGlite) {
  let open = false;
  return {
    waitReady: db.waitReady,
    isInTransaction: () => open || db.isInTransaction(),
    runExclusive: <T>(run: () => Promise<T>) => db.runExclusive(run),
    exec: (sql: string) => {
      open = false;
      return db.exec(sql);
    },
    execProtocolRawStream: (
      message: Uint8Array,
      options: Parameters<PGlite["execProtocolRawStream"]>[1],
    ) => {
      open = "PBDECH".includes(String.fromCharCode(message[0]));
      return db.execProtocolRawStream(message, options);
    },
  } as unknown as PGlite;
}

// An in-memory Postgres with every migration applied, on a free loopback port.
export async function startDatabase() {
  const db = await PGlite.create({ extensions: { unaccent, pg_trgm } });
  const dir = "prisma/migrations";
  for (const name of readdirSync(dir).sort())
    if (!name.endsWith(".toml"))
      await db.exec(readFileSync(`${dir}/${name}/migration.sql`, "utf8"));
  const port = await freePort();
  await new PGLiteSocketServer({
    db: oneAtATime(db),
    port,
    host: "127.0.0.1",
    maxConnections: 50,
  }).start();
  return `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?sslmode=disable`;
}
