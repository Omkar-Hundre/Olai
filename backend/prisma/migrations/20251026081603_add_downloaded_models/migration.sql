-- CreateTable
CREATE TABLE "downloaded_models" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "modelName" TEXT NOT NULL,
    "modelType" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'huggingface',
    "description" TEXT,
    "task" TEXT,
    "size" BIGINT NOT NULL,
    "localPath" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'downloaded',
    "isSystemModel" BOOLEAN NOT NULL DEFAULT false,
    "metadata" TEXT,
    "lastUsedAt" DATETIME,
    "usageCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "downloaded_models_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "downloaded_models_userId_modelType_idx" ON "downloaded_models"("userId", "modelType");

-- CreateIndex
CREATE INDEX "downloaded_models_userId_isSystemModel_idx" ON "downloaded_models"("userId", "isSystemModel");

-- CreateIndex
CREATE UNIQUE INDEX "downloaded_models_userId_modelId_key" ON "downloaded_models"("userId", "modelId");
