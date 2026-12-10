import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { getDefaultCommission } from "@/lib/settings";
import { formatPct } from "@/lib/labels";
import { ActionForm } from "@/components/action-form";
import { setDefaultCommission } from "../actions";

export default async function ComisionesPage() {
  await requireAdmin();
  const general = await getDefaultCommission();
  const custom = await db.restaurant.findMany({ where: { commissionPct: { not: null } }, orderBy: { name: "asc" } });
  return (
    <>
      <Link href="/admin/mas" className="-mt-2 inline-flex min-h-11 w-fit items-center gap-1 font-semibold no-underline">
        <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3 5 8l5 5" /></svg>
        Más
      </Link>
      <header className="flex flex-col gap-2">
        <h1 className="titulo">Comisiones</h1>
        <p className="text-sm text-gris">La comisión no se descuenta de cada pago: al local le llega todo y se calcula en el resumen de cada día.</p>
      </header>
      <section className="flex flex-col gap-3 rounded-[18px] bg-mostaza p-[18px]">
        <p className="font-display text-lg font-bold">General</p>
        <p className="font-display text-[56px] leading-none font-extrabold">{formatPct(general)}</p>
        <ActionForm action={setDefaultCommission} submitLabel="Guardar" className="flex items-end gap-2">
          <label className="etiqueta flex-1">
            Nueva comisión general (%)
            <input className="campo border-tinta font-normal" name="commissionPct" inputMode="decimal" defaultValue={general ?? ""} />
            <span className="text-xs font-normal">Vacío = sin comisión.</span>
          </label>
        </ActionForm>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="subtitulo">Con comisión propia</h2>
        <ul className="ticket px-4 pt-1 pb-7">
          {custom.map((r) => (
            <li key={r.id} className="flex items-center justify-between border-b-2 border-dashed border-[#E4E6EA] py-3 last:border-0">
              <Link className="font-semibold" href={`/admin/locales/${r.id}`}>{r.name}</Link>
              <strong className="font-display text-xl font-extrabold">{formatPct(r.commissionPct)}</strong>
            </li>
          ))}
          {custom.length === 0 && <li className="py-3 text-sm text-gris">Ninguno. Todos usan la general.</li>}
        </ul>
      </section>
    </>
  );
}
