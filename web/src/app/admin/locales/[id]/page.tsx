import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { actionLabel, formatPct } from "@/lib/labels";
import { getDefaultCommission } from "@/lib/settings";
import { ActionForm } from "@/components/action-form";
import { SelloEstado } from "@/components/sello";
import { AbrirLink, CopiarLink } from "@/components/copiar-link";
import { appUrl } from "@/lib/avisos";
import { resetPassword, setRestaurantStatus, updateRestaurant } from "../../actions";

const fechaHora = (d: Date) =>
  d.toLocaleString("es-AR", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" });

function Estado({ id, status, label, className }: { id: string; status: string; label: string; className: string }) {
  return (
    <ActionForm action={setRestaurantStatus} submitLabel={label} buttonClass={className} buttonFull className="flex flex-1 flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
    </ActionForm>
  );
}

export default async function LocalPage({ params }: PageProps<"/admin/locales/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const r = await db.restaurant.findUnique({
    where: { id },
    include: { owner: true, soldBy: true, _count: { select: { customers: true } } },
  });
  if (!r) notFound();
  const [general, activity] = await Promise.all([
    getDefaultCommission(),
    db.activityLog.findMany({
      where: { entity: "local", entityId: r.id },
      include: { actor: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);
  const pct = r.commissionPct ?? general;
  const linkPublico = `${appUrl()}/l/${r.slug}`;
  // El panel es el mismo para todos los locales: el dueño entra con su usuario y cae en /local.
  const linkPanel = `${appUrl()}/ingresar`;

  // Lo mínimo para publicar. Carta, horarios y cobro se suman con el bloque 2 (Alta del local).
  const checklist = [
    { label: "Nombre", done: !!r.name },
    { label: "Dirección", done: !!r.address },
    { label: "Teléfono", done: !!r.phone },
    { label: "Dueño con usuario activo", done: r.owner.active },
  ];
  const listos = checklist.filter((c) => c.done).length;
  const publicado = r.status === "PUBLISHED";

  return (
    <>
      <Link href="/admin/locales" className="-mt-2 inline-flex min-h-11 w-fit items-center gap-1 font-semibold no-underline">
        <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3 5 8l5 5" /></svg>
        Locales
      </Link>

      <section className="ticket flex flex-col gap-3 px-[18px] pt-[18px] pb-8">
        <div className="flex items-start justify-between gap-2.5">
          <span className="text-[13px] font-bold text-gris">Alta {r.createdAt.toLocaleDateString("es-AR")}</span>
          <SelloEstado status={r.status} />
        </div>
        <h1 className="font-display text-[32px] leading-[1.02] font-extrabold tracking-[-0.03em]">{r.name}</h1>
        <div className="flex flex-col gap-0.5">
          <div className="-my-1.5 flex items-center gap-1">
            <a href={`/l/${r.slug}`} target="_blank" rel="noopener" className="min-w-0 text-[15px] font-semibold break-all">
              {linkPublico}
            </a>
            <span className="flex flex-none">
              <CopiarLink texto={linkPublico} className="text-tinta hover:bg-[#EFF0F3]" />
              <AbrirLink href={`/l/${r.slug}`} className="text-tinta hover:bg-[#EFF0F3]" />
            </span>
          </div>
          {r.status !== "PUBLISHED" && <p className="text-sm text-gris">El link anda cuando el local está publicado.</p>}
        </div>
        {r.status === "PAUSED" && (
          <p className="rounded-[10px] bg-rojo-claro px-3 py-2.5 text-sm text-[#8E1526]">
            Motivo: <strong>{r.pauseReason ?? "sin anotar"}</strong>. No aparece en la app.
          </p>
        )}
        <div className="punteada grid grid-cols-2 gap-2.5 pt-3 text-sm">
          <div><div className="text-gris">Comisión</div><strong className="font-display text-[22px] font-extrabold">{formatPct(pct)}</strong></div>
          <div><div className="text-gris">Clientes</div><strong className="font-display text-[22px] font-extrabold">{r._count.customers}</strong></div>
        </div>
      </section>

      <section className="tarjeta flex flex-col gap-3">
        {publicado ? (
          <h2 className="subtitulo">Estado</h2>
        ) : (
          <>
            <h2 className="subtitulo flex items-center justify-between">
              Para publicar
              <span className={`font-sans text-sm font-semibold ${listos === checklist.length ? "text-verde" : "text-rojo"}`}>{listos} de {checklist.length}</span>
            </h2>
            <ul className="flex flex-col gap-2 text-[15px]">
              {checklist.map((c) => (
                <li key={c.label} className="flex items-center gap-2.5">
                  <span aria-hidden="true" className={`grid size-5 flex-none place-items-center rounded-full text-xs font-bold text-white ${c.done ? "bg-verde" : "border-2 border-linea bg-white"}`}>{c.done ? "✓" : ""}</span>
                  <span className={c.done ? "" : "text-gris"}>{c.label}{c.done ? "" : " (falta)"}</span>
                </li>
              ))}
              <li className="text-sm text-gris">Carta, horarios y cobro se suman con el alta del local.</li>
            </ul>
          </>
        )}
        <div className={`flex flex-col gap-2.5 sm:flex-row ${publicado ? "" : "punteada pt-3"}`}>
          {r.status !== "PUBLISHED" && <Estado id={r.id} status="PUBLISHED" label={r.status === "PAUSED" ? "Publicar de nuevo" : "Publicar"} className="btn" />}
          {r.status !== "DRAFT" && <Estado id={r.id} status="DRAFT" label="Volver a borrador" className="btn-claro" />}
        </div>
        {r.status !== "PAUSED" && (
          <details className="group rounded-xl border-2 border-rojo px-3">
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-rojo">Pausar el local…</summary>
            <ActionForm action={setRestaurantStatus} submitLabel="Pausar" buttonClass="btn-peligro" buttonFull className="flex flex-col gap-3 pb-3">
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="status" value="PAUSED" />
              <label className="etiqueta">
                ¿Por qué lo pausás?
                <input className="campo font-normal" name="pauseReason" list="motivos" required placeholder="Falta de pago, lo pidió el local…" />
              </label>
              <datalist id="motivos">
                <option value="Falta de pago" />
                <option value="Lo pidió el local" />
                <option value="Problemas con pedidos" />
              </datalist>
            </ActionForm>
          </details>
        )}
      </section>

      <section className="flex flex-col gap-2.5 rounded-2xl bg-tinta p-4 text-white">
        <div className="flex items-start justify-between gap-2.5">
          <div className="text-[15px] leading-snug">
            <span className="text-[13px] text-[#D6D4E0]">Dueño</span>
            <br />
            <strong className="font-semibold">{r.owner.name}</strong>
            {!r.owner.active && <span className="ml-2 text-[#FF8A98]">(bloqueado)</span>}
            <br />
            {r.owner.email}
          </div>
          {r.owner.phone && (
            <a href={`tel:${r.owner.phone.replace(/[^\d+]/g, "")}`} aria-label={`Llamar a ${r.owner.name}`} className="grid size-12 flex-none place-items-center rounded-full bg-mostaza text-tinta">
              <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3h3l2 5-2.5 1.5a11 11 0 0 0 5 5L14 12l5 2v3a2 2 0 0 1-2 2A15 15 0 0 1 3 5a2 2 0 0 1 2-2" /></svg>
            </a>
          )}
        </div>
        <div className="border-t-2 border-dashed border-[#3A3850] pt-2.5 text-[15px] leading-snug">
          <span className="text-[13px] text-[#D6D4E0]">Panel del local</span>
          <div className="-my-1.5 flex items-center gap-1">
            <span className="min-w-0 break-all">{linkPanel}</span>
            <span className="flex flex-none">
              <CopiarLink texto={linkPanel} className="text-white hover:bg-white/10" />
              <AbrirLink href="/ingresar" className="text-white hover:bg-white/10" />
            </span>
          </div>
          <span className="text-[13px] text-[#D6D4E0]">Entra con {r.owner.email} y su clave.</span>
        </div>
        <ActionForm action={resetPassword} submitLabel="Generar contraseña temporal" buttonClass="btn-claro" buttonFull className="flex flex-col gap-2 text-tinta">
          <input type="hidden" name="id" value={r.owner.id} />
        </ActionForm>
      </section>

      <details className="tarjeta py-1">
        <summary className="subtitulo flex min-h-12 cursor-pointer items-center">Datos y comisión</summary>
        <ActionForm action={updateRestaurant} submitLabel="Guardar" buttonFull className="flex flex-col gap-3 pb-3">
          <input type="hidden" name="id" value={r.id} />
          <label className="etiqueta">Nombre<input className="campo font-normal" name="name" defaultValue={r.name} required /></label>
          <label className="etiqueta">Dirección<input className="campo font-normal" name="address" defaultValue={r.address ?? ""} /></label>
          <label className="etiqueta">Teléfono<input className="campo font-normal" name="phone" type="tel" defaultValue={r.phone ?? ""} /></label>
          <label className="etiqueta">Descripción<textarea className="campo font-normal" name="description" rows={2} defaultValue={r.description ?? ""} /></label>
          <label className="etiqueta">
            Comisión propia (%)
            <input className="campo font-normal" name="commissionPct" inputMode="decimal" defaultValue={r.commissionPct ?? ""} />
            <span className="text-xs font-normal text-gris">Vacío = usa la general ({general === null ? "sin definir" : formatPct(general)}).</span>
          </label>
          <label className="etiqueta">Notas internas<textarea className="campo font-normal" name="internalNotes" rows={3} defaultValue={r.internalNotes ?? ""} /></label>
        </ActionForm>
      </details>

      {r.internalNotes && (
        <section className="flex flex-col gap-1.5 rounded-2xl bg-mostaza-claro p-4">
          <h2 className="font-display text-lg font-bold">Notas internas</h2>
          <p className="text-sm whitespace-pre-line text-[#3D3200]">{r.internalNotes}</p>
          <p className="text-xs text-[#3D3200]">Lo dio de alta {r.soldBy?.name ?? "—"}.</p>
        </section>
      )}

      <section className="flex flex-col gap-1.5">
        <h2 className="font-display text-lg font-bold">Actividad</h2>
        <ul className="ticket px-4 pt-1 pb-7 text-sm">
          {activity.map((a) => (
            <li key={a.id} className="border-b-2 border-dashed border-[#E4E6EA] py-2.5 last:border-0">
              <span className="text-gris">{fechaHora(a.createdAt)}</span>
              <br />
              <strong className="font-semibold">{a.actor?.name ?? "Sistema"}</strong> · {actionLabel(a.action)}
              {a.detail && `: ${a.detail}`}
            </li>
          ))}
          {activity.length === 0 && <li className="py-2.5 text-gris">Sin movimientos.</li>}
        </ul>
      </section>
    </>
  );
}
