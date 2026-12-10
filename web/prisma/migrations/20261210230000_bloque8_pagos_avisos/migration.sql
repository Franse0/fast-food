-- AlterTable
ALTER TABLE "Membership" ADD COLUMN "mpPreapprovalId" TEXT;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "providerId" TEXT;

-- AlterTable
ALTER TABLE "Restaurant" ADD COLUMN "mpAccessToken" TEXT;
ALTER TABLE "Restaurant" ADD COLUMN "mpRefreshToken" TEXT;
ALTER TABLE "Restaurant" ADD COLUMN "mpTokenExpiresAt" DATETIME;
ALTER TABLE "Restaurant" ADD COLUMN "mpUserId" TEXT;

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "channel" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "subject" TEXT,
    "text" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "entity" TEXT,
    "entityId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" DATETIME
);

-- CreateTable
CREATE TABLE "PasswordReset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "usedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PasswordReset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CommissionSettlement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "base" INTEGER NOT NULL,
    "pct" REAL NOT NULL,
    "amount" INTEGER NOT NULL,
    "paidAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CommissionSettlement_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Notification_status_createdAt_idx" ON "Notification"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordReset_tokenHash_key" ON "PasswordReset"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "CommissionSettlement_restaurantId_day_key" ON "CommissionSettlement"("restaurantId", "day");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_mpPreapprovalId_key" ON "Membership"("mpPreapprovalId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_providerId_key" ON "Payment"("providerId");

