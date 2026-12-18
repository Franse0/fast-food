import Link from "next/link";
import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { redirect } from "next/navigation";
import { pasosParaPublicar } from "@/lib/local-service";
import { ActionForm } from "@/components/action-form";
import { SelloEstado } from "@/components/sello";
import { logout } from "@/app/ingresar/actions";
import { cambiarPedidosAbiertos, publicar } from "./actions";

const pesos = (n: number) => `$ ${n.toLocaleString("es-AR")}`;

function Flecha() {
  return <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="#4F5260" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 3 5 5-5 5" /></svg>;
}

function Paso({ href, label, sub, ok }: { href: string; label: string; sub: string; ok: boolean | null }) {
  return (
    <li>
      <Link href={href} className="flex min-h-16 items-center gap-3 rounded-2xl bg-white px-4 py-3 text-tinta no-underline">
        <span aria-hidden="true" className={`grid size-[26px] flex-none place-items-center rounded-full text-[13px] font-bold ${ok === true ? "bg-verde text-white" : ok === false ? "border-[3px] border-mostaza bg-mostaza-claro" : "bg-fondo"}`}>
          {ok ? "✓" : ""}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <strong className="font-semibold">{label}{ok === false && <span className="sr-only"> (falta)</span>}</strong>
          <span className="truncate text-[13px] text-gris">{sub}</span>
        </span>
        <Flecha />
      </Link>
    </li>
  );
}

export default async function MiLocalPage() {
  const { user, restaurant: r, rol } = await requireLocal({ gestion: false });

  if (rol === "KITCHEN" || rol === "CASHIER") redirect("/local/pedidos");

  const [pasos, mesas, beneficios, equipo] = await Promise.all([
    pasosParaPublicar(r.id),
    db.diningTable.count({ where: { restaurantId: r.id } }),
    db.benefit.count({ where: { restaurantId: r.id } }),
    db.restaurantStaff.count({ where: { restaurantId: r.id } }),
  ]);
  const listos = pasos.filter((p) => p.ok).length;
  const faltan = pasos.length - listos;

  return (
    <>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 text-sm text-gris">Mi local</p>
          <h1 className="font-display text-[30px] leading-[1.02] font-extrabold tracking-[-0.03em]">{r.name}</h1>
        </div>
        <SelloEstado status={r.status} className="mt-6" />
      </header>

      {r.status === "PUBLISHED" ? (
        <section aria-label="Pedidos" className={`flex flex-wrap items-center justify-between gap-3 rounded-[18px] border-l-8 bg-white p-[18px] ${r.ordersOpen ? "border-verde" : "border-rojo"}`}>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-xs font-semibold tracking-[.06em] text-gris uppercase">Estado ahora</span>
            <strong className="flex items-center gap-2 font-display text-lg font-bold">
              <span aria-hidden="true" className={`size-2.5 rounded-full ${r.ordersOpen ? "bg-verde" : "bg-rojo"}`} />
              {r.ordersOpen ? "Recibiendo pedidos" : "Pedidos en pausa"}
            </strong>
            <span className="text-[13px] text-gris">{r.ordersOpen ? "Si la cocina se satura, pausalos. Los clientes siguen viendo el local." : "Los clientes ven el local pero no pueden pedir hasta que los reanudes."}</span>
          </span>
          <form action={cambiarPedidosAbiertos}>
            <input type="hidden" name="abiertos" value={String(!r.ordersOpen)} />
            <button className={r.ordersOpen ? "btn-claro px-3.5" : "btn px-3.5"}>{r.ordersOpen ? "Pausar pedidos" : "Reanudar pedidos"}</button>
          </form>
        </section>
      ) : (
        <section className="flex flex-col gap-3 rounded-[18px] bg-tinta p-[18px] text-white">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-lg font-bold">Para aparecer en la app</h2>
            <strong className="font-display text-xl text-mostaza">{listos} de {pasos.length}</strong>
          </div>
          <div role="img" aria-label={`${listos} de ${pasos.length} listos`} className="flex gap-1">
            {pasos.map((p) => <span key={p.key} className={`h-2.5 flex-1 rounded-full ${p.ok ? "bg-[#3FB07A]" : "bg-white/20"}`} />)}
          </div>
          <p className="text-sm text-[#D6D4E0]">
            {faltan ? `Te falta ${pasos.filter((p) => !p.ok).map((p) => p.label.toLowerCase()).join(" y ")}.` : "Está todo. Publicalo cuando quieras."}
          </p>
          {r.status === "PAUSED" && <p className="rounded-[10px] bg-rojo-claro px-3 py-2.5 text-sm text-[#8E1526]">La plataforma pausó tu local: {r.pauseReason ?? "escribinos"}.</p>}
        </section>
      )}

      <ul className="flex flex-col gap-2 lg:grid lg:grid-cols-2 lg:gap-3">
        {pasos.map((p) => <Paso key={p.key} href={p.href} label={p.label} sub={p.sub} ok={p.ok} />)}
      </ul>

      <h2 className="subtitulo mt-1">Opcional</h2>
      <ul className="flex flex-col gap-2 lg:grid lg:grid-cols-3 lg:gap-3">
        <Paso href="/local/mesas" label="Mesas y seña" ok={mesas > 0 ? true : null}
          sub={mesas ? `${mesas} mesas${r.depositMode === "NONE" ? ", sin seña" : `, seña ${pesos(r.depositAmount ?? 0)}${r.depositMode === "PER_PERSON" ? " por persona" : ""}`}` : "Para tomar reservas"} />
        <Paso href="/local/club" label="Club de socios" ok={r.clubEnabled ? true : null}
          sub={r.clubEnabled ? `${beneficios} beneficios, ${pesos(r.clubPrice ?? 0)} por mes` : "Apagado"} />
        <Paso href="/local/equipo" label="Equipo" ok={null} sub={equipo ? `Vos y ${equipo} ${equipo === 1 ? "persona" : "personas"} más` : "Sumá encargado, cocina o caja"} />
      </ul>

      {r.status === "DRAFT" && (
        <ActionForm action={publicar} submitLabel={faltan ? `Publicar (faltan ${faltan} pasos)` : "Publicar mi local"} buttonFull className="flex flex-col gap-2">
          <span />
        </ActionForm>
      )}

      <div className="mt-2 flex items-center gap-3 rounded-[18px] bg-white px-[18px] py-4 lg:hidden">
        <span className="flex min-w-0 flex-1 flex-col">
          <strong className="font-semibold">{user.name}</strong>
          <span className="truncate text-[13px] text-gris">{user.email}</span>
        </span>
        <form action={logout}><button className="btn-claro px-3.5">Salir</button></form>
      </div>
    </>
  );
}
