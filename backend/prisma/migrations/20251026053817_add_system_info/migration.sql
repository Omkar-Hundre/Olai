-- CreateTable
CREATE TABLE "system_infos" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "arch" TEXT NOT NULL,
    "hostname" TEXT NOT NULL,
    "uptime" REAL NOT NULL,
    "cpuModel" TEXT NOT NULL,
    "cpuCores" INTEGER NOT NULL,
    "cpuSpeed" REAL NOT NULL,
    "cpuUsage" REAL NOT NULL,
    "memoryTotal" BIGINT NOT NULL,
    "memoryFree" BIGINT NOT NULL,
    "memoryUsed" BIGINT NOT NULL,
    "memoryUsage" REAL NOT NULL,
    "storageTotal" BIGINT NOT NULL,
    "storageFree" BIGINT NOT NULL,
    "storageUsed" BIGINT NOT NULL,
    "storageUsage" REAL NOT NULL,
    "gpuModel" TEXT,
    "gpuMemory" BIGINT,
    "gpuUsage" REAL,
    "networkInterfaces" TEXT NOT NULL,
    "osName" TEXT NOT NULL,
    "osVersion" TEXT NOT NULL,
    "osBuild" TEXT NOT NULL,
    "nodeVersion" TEXT NOT NULL,
    "nodePlatform" TEXT NOT NULL,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "system_infos_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "system_infos_userId_timestamp_idx" ON "system_infos"("userId", "timestamp");
