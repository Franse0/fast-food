-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Restaurant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "pauseReason" TEXT,
    "address" TEXT,
    "mapsUrl" TEXT,
    "phone" TEXT,
    "description" TEXT,
    "commissionPct" REAL,
    "internalNotes" TEXT,
    "cuisine" TEXT,
    "openingHours" TEXT,
    "prepMinutes" INTEGER NOT NULL DEFAULT 20,
    "ordersOpen" BOOLEAN NOT NULL DEFAULT true,
    "depositMode" TEXT NOT NULL DEFAULT 'NONE',
    "depositAmount" INTEGER,
    "reservationMinutes" INTEGER NOT NULL DEFAULT 120,
    "clubEnabled" BOOLEAN NOT NULL DEFAULT false,
    "clubPrice" INTEGER,
    "payoutMethod" TEXT,
    "mpUserId" TEXT,
    "mpAccessToken" TEXT,
    "mpRefreshToken" TEXT,
    "mpTokenExpiresAt" DATETIME,
    "payoutAlias" TEXT,
    "payoutHolder" TEXT,
    "taxId" TEXT,
    "ownerId" TEXT NOT NULL,
    "soldById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Restaurant_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Restaurant_soldById_fkey" FOREIGN KEY ("soldById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Restaurant" ("address", "clubEnabled", "clubPrice", "commissionPct", "createdAt", "cuisine", "depositAmount", "depositMode", "description", "id", "internalNotes", "mapsUrl", "mpAccessToken", "mpRefreshToken", "mpTokenExpiresAt", "mpUserId", "name", "openingHours", "ordersOpen", "ownerId", "pauseReason", "payoutAlias", "payoutHolder", "payoutMethod", "phone", "prepMinutes", "slug", "soldById", "status", "taxId", "updatedAt") SELECT "address", "clubEnabled", "clubPrice", "commissionPct", "createdAt", "cuisine", "depositAmount", "depositMode", "description", "id", "internalNotes", "mapsUrl", "mpAccessToken", "mpRefreshToken", "mpTokenExpiresAt", "mpUserId", "name", "openingHours", "ordersOpen", "ownerId", "pauseReason", "payoutAlias", "payoutHolder", "payoutMethod", "phone", "prepMinutes", "slug", "soldById", "status", "taxId", "updatedAt" FROM "Restaurant";
DROP TABLE "Restaurant";
ALTER TABLE "new_Restaurant" RENAME TO "Restaurant";
CREATE UNIQUE INDEX "Restaurant_slug_key" ON "Restaurant"("slug");
CREATE INDEX "Restaurant_ownerId_idx" ON "Restaurant"("ownerId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
