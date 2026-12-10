import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export default async function AdminHome() {
  await requireAdmin();
  const [published, draft, paused, owners, customers] = await Promise.all([
    db.restaurant.count({ where: { status: "PUBLISHED" } }),
    db.restaurant.count({ where: { status: "DRAFT" } }),
    db.restaurant.count({ where: { status: "PAUSED" } }),
    db.user.count({ where: { role: "OWNER" } }),
    db.user.count({ where: { role: "CUSTOMER" } }),
  ]);
  const stats = [
    { label: "Locales publicados", value: published },
    { label: "Locales en borrador", value: draft },
    { label: "Locales pausados", value: paused },
    { label: "Dueños", value: owners },
    { label: "Clientes", value: customers },
  ];
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Inicio</h1>
        <Link href="/admin/locales/nuevo" className="btn">Dar de alta un local</Link>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="card">
            <p className="text-2xl font-semibold">{s.value}</p>
            <p className="text-sm text-stone-500">{s.label}</p>
          </div>
        ))}
      </div>
      <p className="text-sm text-stone-500">
        Los pedidos, las reservas, los socios y los pagos se suman a estos números cuando estén esos bloques.
      </p>
    </div>
  );
}
