-- CreateTable
CREATE TABLE "ApiProviderConfig" (
    "id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "requestsUsed" INTEGER NOT NULL DEFAULT 0,
    "requestLimit" INTEGER,
    "lastUsedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApiProviderConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ApiProviderConfig_provider_key" ON "ApiProviderConfig"("provider");
