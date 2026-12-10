import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { RESTAURANT_STATUS, actionLabel } from "@/lib/labels";
import { getDefaultCommission } from "@/lib/settings";
import { ActionForm } from "@/components/action-form";
import { resetPassword, setRestaurantStatus, updateRestaurant } from "../../actions";

export default async function LocalPage({ params }: PageProps<"/admin/locales/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const r = await db.restaurant.findUnique({
    where: { id },
    include: { owner: true, soldBy: true, _count: { select: { customers: true } } },
  });
  if (!r) notFound();
  const defaultCommission = await getDefaultCommission();
  const activity = await db.activityLog.findMany({
    where: { entity: "local", entityId: r.id },
    include: { actor: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  // Lo mínimo para publicar. Carta, horarios y cobro se suman con el bloque 2 (Alta del local).
  const checklist = [
    { label: "Nombre", done: !!r.name },
    { label: "Dirección", done: !!r.address },
    { label: "Teléfono", done: !!r.phone },
    { label: "Dueño con usuario activo", done: r.owner.active },
    { label: "Carta, horarios y cuenta de cobro (llegan con el bloque 2)", done: false, pending: true },
  ];

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div>
        <Link href="/admin/locales" className="text-sm text-stone-500 underline">← Locales</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{r.name}</h1>
          <span className="rounded-full bg-stone-200 px-3 py-1 text-xs font-medium">{RESTAURANT_STATUS[r.status]}</span>
        </div>
        {r.status === "PAUSED" && r.pauseReason && (
          <p className="mt-1 text-sm text-stone-600">Motivo de la pausa: {r.pauseReason}</p>
        )}
      </div>

      <section className="card flex flex-col gap-3">
        <h2 className="font-medium">Estado</h2>
        <div className="flex flex-wrap items-end gap-2">
          {r.status !== "PUBLISHED" && (
            <form action={setRestaurantStatus}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="status" value="PUBLISHED" />
              <button className="btn">Publicar</button>
            </form>
          )}
          {r.status !== "PAUSED" && (
            <form action={setRestaurantStatus} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="status" value="PAUSED" />
              <input className="input w-64" name="pauseReason" placeholder="Motivo (falta de pago, pedido del local…)" />
              <button className="btn-danger">Pausar</button>
            </form>
          )}
          {r.status !== "DRAFT" && (
            <form action={setRestaurantStatus}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="status" value="DRAFT" />
              <button className="btn-secondary">Volver a borrador</button>
            </form>
          )}
        </div>
        <div>
          <p className="mb-1 text-sm font-medium text-stone-700">Checklist para publicar</p>
          <ul className="text-sm">
            {checklist.map((c) => (
              <li key={c.label} className={c.pending ? "text-stone-400" : c.done ? "text-green-700" : "text-red-700"}>
                {c.done ? "✓" : "○"} {c.label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card">
        <h2 className="mb-3 font-medium">Datos del local</h2>
        <ActionForm action={updateRestaurant} submitLabel="Guardar cambios" className="grid gap-4 md:grid-cols-2">
          <input type="hidden" name="id" value={r.id} />
          <div className="md:col-span-2">
            <label className="label" htmlFor="name">Nombre</label>
            <input className="input" id="name" name="name" defaultValue={r.name} required />
          </div>
          <div>
            <label className="label" htmlFor="address">Dirección</label>
            <input className="input" id="address" name="address" defaultValue={r.address ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="phone">Teléfono</label>
            <input className="input" id="phone" name="phone" defaultValue={r.phone ?? ""} />
          </div>
          <div className="md:col-span-2">
            <label className="label" htmlFor="description">Descripción</label>
            <textarea className="input" id="description" name="description" rows={2} defaultValue={r.description ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="commissionPct">Comisión propia (%)</label>
            <input className="input" id="commissionPct" name="commissionPct" inputMode="decimal" defaultValue={r.commissionPct ?? ""} />
            <p className="mt-1 text-xs text-stone-500">
              Vacío = usa la general ({defaultCommission === null ? "sin definir" : `${defaultCommission}%`}).
            </p>
          </div>
          <div className="md:col-span-2">
            <label className="label" htmlFor="internalNotes">Notas internas</label>
            <textarea className="input" id="internalNotes" name="internalNotes" rows={3} defaultValue={r.internalNotes ?? ""} />
          </div>
        </ActionForm>
      </section>

      <section className="card flex flex-col gap-3">
        <h2 className="font-medium">Dueño</h2>
        <p className="text-sm">
          {r.owner.name} · {r.owner.email}
          {r.owner.phone && ` · ${r.owner.phone}`}
          {!r.owner.active && <span className="ml-2 text-red-700">(bloqueado)</span>}
        </p>
        <ActionForm action={resetPassword} submitLabel="Generar contraseña temporal" buttonClass="btn-secondary" className="flex flex-col gap-2">
          <input type="hidden" name="id" value={r.owner.id} />
        </ActionForm>
      </section>

      <section className="card text-sm text-stone-600">
        <p>Clientes asociados: {r._count.customers}</p>
        <p>Dado de alta por: {r.soldBy?.name ?? "—"} el {r.createdAt.toLocaleDateString("es-AR")}</p>
      </section>

      <section className="card">
        <h2 className="mb-3 font-medium">Actividad del local</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {activity.map((a) => (
            <li key={a.id}>
              <span className="text-stone-500">{a.createdAt.toLocaleString("es-AR")}</span> · {a.actor?.name ?? "Sistema"} · {actionLabel(a.action)}
              {a.detail && ` · ${a.detail}`}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
