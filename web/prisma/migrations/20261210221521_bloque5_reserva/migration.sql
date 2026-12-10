/*
  Warnings:

  - Added the required column `publicToken` to the `Reservation` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Reservation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "customerId" TEXT,
    "publicToken" TEXT NOT NULL,
    "people" INTEGER NOT NULL,
    "date" DATETIME NOT NULL,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "tableId" TEXT,
    "deposit" INTEGER NOT NULL DEFAULT 0,
    "rejectReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Reservation_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Reservation_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "DiningTable" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Reservation" ("createdAt", "customerId", "customerName", "customerPhone", "date", "deposit", "id", "notes", "people", "rejectReason", "restaurantId", "status", "tableId", "updatedAt") SELECT "createdAt", "customerId", "customerName", "customerPhone", "date", "deposit", "id", "notes", "people", "rejectReason", "restaurantId", "status", "tableId", "updatedAt" FROM "Reservation";
DROP TABLE "Reservation";
ALTER TABLE "new_Reservation" RENAME TO "Reservation";
CREATE UNIQUE INDEX "Reservation_publicToken_key" ON "Reservation"("publicToken");
CREATE INDEX "Reservation_restaurantId_date_idx" ON "Reservation"("restaurantId", "date");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
