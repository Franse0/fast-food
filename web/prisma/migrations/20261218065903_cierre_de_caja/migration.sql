-- CreateTable
CREATE TABLE "CashClose" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "abiertaDesde" DATETIME NOT NULL,
    "cerradaEn" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cobrado" INTEGER NOT NULL,
    "devuelto" INTEGER NOT NULL,
    "neto" INTEGER NOT NULL,
    "mp" INTEGER NOT NULL,
    "transferencia" INTEGER NOT NULL,
    "pct" REAL NOT NULL,
    "comision" INTEGER NOT NULL,
    "movimientos" INTEGER NOT NULL,
    "cerradaPorId" TEXT,
    CONSTRAINT "CashClose_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "CashClose_restaurantId_cerradaEn_idx" ON "CashClose"("restaurantId", "cerradaEn");
