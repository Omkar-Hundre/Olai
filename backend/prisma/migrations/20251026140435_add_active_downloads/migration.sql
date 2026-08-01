-- CreateTable
CREATE TABLE "active_downloads" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "downloadId" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "modelName" TEXT NOT NULL,
    "task" TEXT NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "error" TEXT,
    "downloadedSize" BIGINT NOT NULL DEFAULT 0,
    "totalSize" BIGINT NOT NULL DEFAULT 0,
    "estimatedSize" BIGINT NOT NULL DEFAULT 0,
    "localPath" TEXT,
    "processId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    CONSTRAINT "active_downloads_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "active_downloads_downloadId_key" ON "active_downloads"("downloadId");

-- CreateIndex
CREATE INDEX "active_downloads_userId_status_idx" ON "active_downloads"("userId", "status");

-- CreateIndex
CREATE INDEX "active_downloads_downloadId_idx" ON "active_downloads"("downloadId");

-- CreateIndex
CREATE INDEX "active_downloads_status_createdAt_idx" ON "active_downloads"("status", "createdAt");
