// Ayudas compartidas por las pruebas: base limpia y un local armado.
import { db } from "../src/lib/db";
import { crearLocal } from "../src/lib/admin-service";

export async function limpiar() {
  for (const t of ["notification", "passwordReset", "commissionSettlement", "benefitUse", "membership", "statusChange", "payment", "orderItem", "order", "reservation", "activityLog", "session", "benefit", "diningTable", "product", "category", "restaurantStaff", "restaurantCustomer", "restaurant", "platformSetting", "user"]) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (db as any)[t].deleteMany();
  }
}

export async function armarLocal(nombre = "Empanadas La Barda", email = "ana@ejemplo.com") {
  let admin = await db.user.findFirst({ where: { role: "ADMIN" } });
  admin ??= await db.user.create({ data: { email: "fran@ejemplo.com", name: "Fran", role: "ADMIN", passwordHash: "x" } });
  const r = (await crearLocal(admin.id, { name: nombre, address: "Mitre 10", phone: "298 1", ownerName: "Ana", ownerEmail: email })) as {
    restaurant: { id: string; ownerId: string };
  };
  return { adminId: admin.id, restaurantId: r.restaurant.id, ownerId: r.restaurant.ownerId };
}
