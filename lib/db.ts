import { PrismaClient } from "@/lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Models carrying `deletedAt`. The soft-delete extension below must never touch
 * anything outside this list -- Better Auth's tables have no such column, and
 * injecting the filter there would make every sign-in query fail.
 */
const SOFT_DELETE_MODELS = new Set(["Item", "Tag", "Collection", "Note"]);

/**
 * Read operations whose `where` accepts arbitrary fields. `findUnique` and
 * `findUniqueOrThrow` are included deliberately: Prisma's extendedWhereUnique
 * (GA since 5.0) permits a non-unique field alongside the unique one.
 * Verified in scripts/verify-soft-delete.ts.
 */
const FILTERED_READS = new Set([
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "findUnique",
  "findUniqueOrThrow",
  "count",
  "aggregate",
  "groupBy",
]);

/** A client of its own, for restoring into another database. */
export function createClient(connectionString = process.env.DATABASE_URL!) {
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

const globalForDb = globalThis as unknown as {
  base?: ReturnType<typeof createClient>;
  db?: ReturnType<typeof extend>;
};

function extend(base: ReturnType<typeof createClient>) {
  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!model || !SOFT_DELETE_MODELS.has(model)) return query(args);
          if (!FILTERED_READS.has(operation)) return query(args);

          const a = args as { where?: Record<string, unknown> };
          a.where = { ...a.where, deletedAt: null };
          return query(args);
        },
      },
    },
  });
}

/**
 * Lazy instantiation matters for two reasons: Prisma 7 validates the constructor
 * eagerly, and the Better Auth CLI imports this module transitively when reading
 * auth config (prisma#29590). Constructing at import time breaks both.
 */
function baseClient() {
  globalForDb.base ??= createClient();
  return globalForDb.base;
}

/**
 * The default client. Every read of Item/Tag/Collection/Note is filtered to
 * live rows.
 *
 * IMPORTANT -- two gaps this extension cannot close, by Prisma's own design:
 *
 *   1. Nested reads. `include`/`select` are not intercepted, so
 *      `db.item.findMany({ include: { notes: true } })` WILL return
 *      soft-deleted notes. Always use the shared include helpers in
 *      lib/queries.ts, which carry the filter explicitly.
 *
 *   2. Raw queries. `$queryRaw` reaches the database untouched, so every raw
 *      statement must spell out `"deletedAt" IS NULL` itself.
 *
 * scripts/verify-soft-delete.ts asserts both gaps stay closed in practice.
 */
export function getDb() {
  globalForDb.db ??= extend(baseClient());
  return globalForDb.db;
}

/**
 * Unfiltered escape hatch: the trash view, restore, and permanent delete all
 * need to see rows the extension hides. Nothing else should use this.
 */
export function getDbUnfiltered() {
  return baseClient();
}
