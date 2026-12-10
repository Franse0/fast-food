import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { ROLES_EQUIPO } from "@/lib/local-service";
import { ActionForm } from "@/components/action-form";
import { Sello } from "@/components/sello";
import { Volver } from "@/components/volver";
import { quitarEmpleado, sumarEmpleado } from "../actions";

export default async function EquipoPage() {
  const { user, restaurant: r } = await requireLocal();
  const equipo = await db.restaurantStaff.findMany({ where: { restaurantId: r.id }, include: { user: true }, orderBy: { createdAt: "asc" } });
  return (
    <>
      <Volver href="/local">Mi local</Volver>
      <header>
        <h1 className="titulo">Equipo</h1>
        <p className="mt-2 text-sm text-gris">Encargado: maneja todo el local. Cocina: ve y avanza pedidos. Caja: cobros y socios.</p>
      </header>
      <ul className="flex flex-col gap-2.5">
        <li className="tarjeta flex items-center gap-3">
          <span className="flex min-w-0 flex-1 flex-col"><strong className="font-semibold">{user.name} (vos)</strong><span className="truncate text-[13px] text-gris">{user.email}</span></span>
          <Sello className="text-[11px] text-tinta">{user.role === "OWNER" ? "Dueño" : "Encargado"}</Sello>
        </li>
        {equipo.filter((e) => e.userId !== user.id).map((e) => (
          <li key={e.userId} className="tarjeta flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <span className="flex min-w-0 flex-1 flex-col"><strong className="font-semibold">{e.user.name}</strong><span className="truncate text-[13px] text-gris">{e.user.email}</span></span>
              <Sello className="text-[11px] text-verde">{ROLES_EQUIPO[e.role]}</Sello>
            </div>
            <form action={quitarEmpleado}>
              <input type="hidden" name="id" value={e.userId} />
              <button className="min-h-11 text-sm font-semibold text-rojo underline">Quitar del equipo</button>
            </form>
          </li>
        ))}
      </ul>
      <details className="tarjeta py-1">
        <summary className="subtitulo flex min-h-12 cursor-pointer items-center">+ Sumar a alguien</summary>
        <ActionForm action={sumarEmpleado} submitLabel="Sumar" resetOnSuccess buttonFull className="flex flex-col gap-3 pb-3">
          <label className="etiqueta">Nombre<input className="campo font-normal" name="name" required maxLength={80} /></label>
          <label className="etiqueta">Email<input className="campo font-normal" name="email" type="email" required autoComplete="off" /></label>
          <label className="etiqueta">
            Rol
            <select className="campo font-normal" name="role" defaultValue="KITCHEN">
              {Object.entries(ROLES_EQUIPO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </ActionForm>
      </details>
    </>
  );
}
