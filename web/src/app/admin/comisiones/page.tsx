import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { getDefaultCommission } from "@/lib/settings";
import { formatPct } from "@/lib/labels";
import { ActionForm } from "@/components/action-form";
import { setDefaultCommission, marcarComisionCobrada } from "../actions";
import { liquidarDia, deudaPorLocal } from "@/lib/comision-service";
import { pesos, isoDia } from "@/lib/formato";

const ayer = () => isoDia(new Date(Date.now() - 86_400_000));

export default async function ComisionesPage({ searchParams }: PageProps<"/admin/comisiones">) {
  await requireAdmin();
  const { dia: d } = await searchParams;
  const dia = typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : ayer();
  const liquidaciones = await liquidarDia(dia);
  const deudas = await deudaPorLocal();
  const nombres = new Map((await db.restaurant.findMany({ where: { id: { in: deudas.map((x) => x.restaurantId) } }, select: { id: true, name: true } })).map((r) => [r.id, r.name]));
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
        <div className="flex items-end justify-between gap-3">
          <h2 className="subtitulo">Resumen del día</h2>
          <form className="flex items-end gap-2">
            <label className="etiqueta">
              <span className="sr-only">Día</span>
              <input className="campo font-normal" type="date" name="dia" defaultValue={dia} />
            </label>
            <button className="btn-claro min-h-11 px-3">Ver</button>
          </form>
        </div>
        <ul className="ticket px-4 pt-1 pb-7">
          {liquidaciones.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 border-b-2 border-dashed border-[#E4E6EA] py-3 last:border-0">
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-semibold">{l.restaurant.name}</span>
                <span className="text-[13px] text-gris">Cobró {pesos(l.base)} · {formatPct(l.pct)}</span>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <strong className="font-display text-xl font-extrabold">{pesos(l.amount)}</strong>
                {l.paidAt ? (
                  <span className="sello text-verde">Cobrada</span>
                ) : l.amount > 0 ? (
                  <form action={marcarComisionCobrada}>
                    <input type="hidden" name="id" value={l.id} />
                    <button className="min-h-11 text-sm font-semibold underline">Marcar cobrada</button>
                  </form>
                ) : null}
              </div>
            </li>
          ))}
          {liquidaciones.length === 0 && <li className="py-3 text-sm text-gris">Ese día ningún local cobró.</li>}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="subtitulo">Falta cobrar</h2>
        <ul className="ticket px-4 pt-1 pb-7">
          {deudas.map((x) => (
            <li key={x.restaurantId} className="flex items-center justify-between border-b-2 border-dashed border-[#E4E6EA] py-3 last:border-0">
              <Link className="font-semibold" href={`/admin/locales/${x.restaurantId}`}>{nombres.get(x.restaurantId)}</Link>
              <span className="text-right"><strong className="font-display text-xl font-extrabold">{pesos(x.monto)}</strong><span className="block text-[13px] text-gris">{x.dias} {x.dias === 1 ? "día" : "días"}</span></span>
            </li>
          ))}
          {deudas.length === 0 && <li className="py-3 text-sm text-gris">Nada pendiente.</li>}
        </ul>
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
