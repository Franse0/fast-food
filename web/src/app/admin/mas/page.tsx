import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { getDefaultCommission } from "@/lib/settings";
import { actionLabel, formatPct } from "@/lib/labels";
import { logout } from "@/app/ingresar/actions";

export default async function MasPage() {
  const admin = await requireAdmin();
  const [general, propias, admins, ultimo] = await Promise.all([
    getDefaultCommission(),
    db.restaurant.count({ where: { commissionPct: { not: null } } }),
    db.user.findMany({ where: { role: "ADMIN" }, select: { id: true, name: true }, orderBy: { createdAt: "asc" } }),
    db.activityLog.findFirst({ include: { actor: true }, orderBy: { createdAt: "desc" } }),
  ]);
  return (
    <>
      <h1 className="titulo">Más</h1>
      <Link href="/admin/comisiones" className="flex items-center justify-between gap-3 rounded-[18px] bg-mostaza p-[18px] text-tinta no-underline">
        <span className="flex flex-col gap-1">
          <strong className="font-display text-[22px] leading-tight font-extrabold">Comisiones</strong>
          <span className="text-sm">{propias} {propias === 1 ? "local tiene" : "locales tienen"} comisión propia.</span>
        </span>
        <span className="font-display text-[40px] leading-none font-extrabold">{formatPct(general)}</span>
      </Link>
      <Link href="/admin/administradores" className="flex items-center justify-between gap-3 rounded-[18px] bg-white p-[18px] text-tinta no-underline">
        <span className="flex flex-col gap-1">
          <strong className="font-display text-[22px] leading-tight font-extrabold">Administradores</strong>
          <span className="text-sm text-gris">{admins.map((a) => (a.id === admin.id ? "Vos" : a.name.split(" ")[0])).join(", ")}</span>
        </span>
      </Link>
      <Link href="/admin/actividad" className="flex flex-col gap-1 rounded-[18px] bg-white p-[18px] text-tinta no-underline">
        <strong className="font-display text-[22px] leading-tight font-extrabold">Actividad</strong>
        <span className="text-sm text-gris">
          {ultimo ? `Último: ${ultimo.actor?.name ?? "Sistema"}, ${actionLabel(ultimo.action).toLowerCase()}.` : "Sin movimientos todavía."}
        </span>
      </Link>
      <div className="mt-3 flex items-center gap-3 rounded-[18px] bg-white px-[18px] py-4">
        <span aria-hidden="true" className="grid size-11 flex-none place-items-center rounded-full bg-tinta font-display text-lg font-extrabold text-mostaza">{admin.name.charAt(0).toUpperCase()}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <strong className="font-semibold">{admin.name}</strong>
          <span className="truncate text-[13px] text-gris">{admin.email}</span>
        </span>
        <form action={logout}><button className="btn-claro px-3.5">Salir</button></form>
      </div>
    </>
  );
}
