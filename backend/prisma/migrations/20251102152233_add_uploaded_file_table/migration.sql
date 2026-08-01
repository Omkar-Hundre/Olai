-- CreateTable
CREATE TABLE "uploaded_files" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "storedName" TEXT NOT NULL,
    "displayName" TEXT,
    "mimeType" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "size" BIGINT NOT NULL,
    "filePath" TEXT NOT NULL,
    "url" TEXT,
    "dimensions" TEXT,
    "duration" REAL,
    "thumbnail" TEXT,
    "metadata" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "lastAccessedAt" DATETIME,
    CONSTRAINT "uploaded_files_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "uploaded_files_userId_createdAt_idx" ON "uploaded_files"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "uploaded_files_userId_fileType_idx" ON "uploaded_files"("userId", "fileType");

-- CreateIndex
CREATE INDEX "uploaded_files_userId_status_idx" ON "uploaded_files"("userId", "status");
