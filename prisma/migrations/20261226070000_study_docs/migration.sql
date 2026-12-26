-- Additive only. Each save is a new row. The primary key stops two devices writing the same version.
CREATE TABLE "StudyDoc" (
    "ownerId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "doc" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("ownerId", "key", "version")
);
CREATE UNIQUE INDEX "StudyDoc_ownerId_id_key" ON "StudyDoc"("ownerId", "id");
