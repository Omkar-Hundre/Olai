-- CreateTable
CREATE TABLE "utility_nodes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nodeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "inputs" TEXT NOT NULL,
    "outputs" TEXT NOT NULL,
    "settings" TEXT,
    "requiresHardware" BOOLEAN NOT NULL DEFAULT false,
    "requiresPermission" TEXT,
    "requiresAuth" BOOLEAN NOT NULL DEFAULT false,
    "authType" TEXT,
    "tags" TEXT NOT NULL,
    "provider" TEXT,
    "pricing" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "utility_nodes_nodeId_key" ON "utility_nodes"("nodeId");

-- CreateIndex
CREATE INDEX "utility_nodes_category_idx" ON "utility_nodes"("category");

-- CreateIndex
CREATE INDEX "utility_nodes_requiresAuth_idx" ON "utility_nodes"("requiresAuth");

-- CreateIndex
CREATE INDEX "utility_nodes_provider_idx" ON "utility_nodes"("provider");
