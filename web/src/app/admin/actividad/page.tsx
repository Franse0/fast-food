import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { actionLabel } from "@/lib/labels";

const TZ = "America/Argentina/Buenos_Aires";
const dia = (d: Date) => d.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
const hora = (d: Date) => d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });

export default async function ActividadPage() {
  await requireAdmin();
  const logs = await db.activityLog.findMany({ include: { actor: true }, orderBy: { createdAt: "desc" }, take: 200 });
  const grupos = new Map<string, typeof logs>();
  for (const l of logs) grupos.set(dia(l.createdAt), [...(grupos.get(dia(l.createdAt)) ?? []), l]);
  return (
    <>
      <Link href="/admin/mas" className="-mt-2 inline-flex min-h-11 w-fit items-center gap-1 font-semibold no-underline">
        <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3 5 8l5 5" /></svg>
        Más
      </Link>
      <h1 className="titulo">Actividad</h1>
      {[...grupos].map(([d, items]) => (
        <section key={d} className="flex flex-col gap-1.5">
          <h2 className="font-display text-lg font-bold first-letter:uppercase">{d}</h2>
          <ul className="ticket px-4 pt-1 pb-7 text-sm">
            {items.map((l) => (
              <li key={l.id} className="grid grid-cols-[48px_1fr] gap-2 border-b-2 border-dashed border-[#E4E6EA] py-2.5 last:border-0">
                <span className="font-semibold text-gris">{hora(l.createdAt)}</span>
                <span>
                  <strong className="font-semibold">{l.actor?.name ?? "Sistema"}</strong> · {actionLabel(l.action)}
                  {l.detail && <span className="text-gris">: {l.detail}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {logs.length === 0 && <p className="tarjeta text-sm text-gris">Sin movimientos todavía.</p>}
    </>
  );
}
