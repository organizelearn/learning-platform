-- Additive only. The application keeps old editions for audit and retries.
CREATE TABLE "StudyEdition" (
    "digest" TEXT PRIMARY KEY,
    "catalog" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "StudyPointer" (
    "id" TEXT PRIMARY KEY,
    "digest" TEXT NOT NULL REFERENCES "StudyEdition"("digest") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "StudyEvent" (
    "ownerId" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "digest" TEXT NOT NULL REFERENCES "StudyEdition"("digest") ON DELETE RESTRICT ON UPDATE CASCADE,
    "receipt" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("ownerId", "id")
);
CREATE INDEX "StudyEvent_ownerId_createdAt_idx" ON "StudyEvent"("ownerId", "createdAt");
CREATE INDEX "StudyEvent_ownerId_topicId_kind_idx" ON "StudyEvent"("ownerId", "topicId", "kind");
