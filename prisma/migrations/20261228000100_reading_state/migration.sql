CREATE TABLE "ReadingState" (
  "ownerId" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "section" TEXT NOT NULL DEFAULT '',
  "branch" TEXT NOT NULL DEFAULT '',
  "fraction" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "favorite" BOOLEAN NOT NULL DEFAULT false,
  "version" INTEGER NOT NULL DEFAULT 1,
  "lastRead" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("ownerId", "key")
);
CREATE INDEX "ReadingState_ownerId_lastRead_idx" ON "ReadingState" ("ownerId", "lastRead");
