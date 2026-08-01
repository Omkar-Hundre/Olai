/*
  Warnings:

  - You are about to drop the `utility_nodes` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "utility_nodes";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "file_storage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "nodeId" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "displayName" TEXT,
    "content" TEXT NOT NULL,
    "format" TEXT NOT NULL DEFAULT 'text/plain',
    "encoding" TEXT NOT NULL DEFAULT 'utf8',
    "size" BIGINT NOT NULL,
    "metadata" TEXT,
    "storageMode" TEXT NOT NULL DEFAULT 'database',
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "lastAccessedAt" DATETIME,
    CONSTRAINT "file_storage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "file_storage_userId_nodeId_idx" ON "file_storage"("userId", "nodeId");

-- CreateIndex
CREATE INDEX "file_storage_userId_createdAt_idx" ON "file_storage"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "file_storage_nodeId_idx" ON "file_storage"("nodeId");
