import { linkAviso } from "@/lib/avisos";
import { BotonWhatsApp } from "@/components/boton-whatsapp";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { AutoRefresh } from "@/components/auto-refresh";
import { Sello } from "@/components/sello";
import { pesos, hora } from "@/lib/formato";
import { ESTADO_PEDIDO } from "@/lib/estados";
import { logout } from "@/app/ingresar/actions";
import { cambiarPedidosAbiertos } from "../actions";
import { moverPedido } from "../dia-actions";

const VISTAS = [
  { estado: "PAID", label: "Nuevos", sig: "PREPARING", boton: "Aceptar" },
  { estado: "PREPARING", label: "En cocina", sig: "READY", boton: "Está listo" },
  { estado: "READY", label: "Listos", sig: "PICKED_UP", boton: "Lo retiraron" },
];

function ahora() {
  return Date.now();
}

export default async function PedidosPage({ searchParams }: PageProps<"/local/pedidos">) {
  const { restaurant: r, rol } = await requireLocal({ roles: ["OWNER", "MANAGER", "KITCHEN", "CASHIER"] });
  const { estado, q } = await searchParams;
  const vista = VISTAS.find((v) => v.estado === estado) ?? VISTAS[0];
  const query = typeof q === "string" ? q.trim() : "";
  const [conteos, pedidos] = await Promise.all([
    db.order.groupBy({ by: ["status"], where: { restaurantId: r.id, status: { in: VISTAS.map((v) => v.estado) } }, _count: true }),
    db.order.findMany({
      where: {
        restaurantId: r.id,
        ...(query ? { OR: [{ customerName: { contains: query } }, ...(Number(query) ? [{ number: Number(query) }] : [])] } : { status: vista.estado }),
      },
      include: { items: true },
      orderBy: { createdAt: "asc" },
      take: 100,
    }),
  ]);
  const cuenta = (e: string) => conteos.find((c) => c.status === e)?._count ?? 0;
  const t = ahora();

  return (
    <>
      <AutoRefresh nuevos={cuenta("PAID")} />
      <header className="flex items-center justify-between gap-3">
        <h1 className="titulo">Pedidos</h1>
        <form action={cambiarPedidosAbiertos} className={rol === "OWNER" || rol === "MANAGER" ? "" : "hidden"}>
          <input type="hidden" name="abiertos" value={String(!r.ordersOpen)} />
          <button className={`chip gap-2 ${r.ordersOpen ? "" : "border-rojo bg-rojo text-white"}`}>
            <span aria-hidden="true" className={`size-2.5 rounded-full ${r.ordersOpen ? "bg-verde" : "bg-white"}`} />
            {r.ordersOpen ? "Abierto" : "Pausado"}
          </button>
        </form>
      </header>
      {!r.ordersOpen && <p className="rounded-[10px] bg-rojo-claro px-3 py-2.5 text-sm text-[#8E1526]">Pedidos en pausa: los clientes no pueden pedir.</p>}

      <nav aria-label="Estado" className="grid grid-cols-3 gap-1.5">
        {VISTAS.map((v) => (
          <Link key={v.estado} href={`/local/pedidos?estado=${v.estado}`} aria-current={!query && v.estado === vista.estado ? "page" : undefined} className="chip justify-center no-underline">
            {v.label} {cuenta(v.estado)}
          </Link>
        ))}
      </nav>
      <form role="search">
        <label htmlFor="q" className="sr-only">Buscar por número o cliente</label>
        <input id="q" className="campo" type="search" name="q" defaultValue={query} placeholder="Buscar por número o cliente" />
      </form>

      <ul className="flex flex-col gap-3">
        {pedidos.map((o) => {
          const v = VISTAS.find((x) => x.estado === o.status);
          const espera = Math.max(0, Math.floor((t - o.createdAt.getTime()) / 60_000));
          return (
            <li key={o.id} className="ticket flex flex-col gap-2.5 px-4 pt-3.5 pb-8">
              <Link href={`/local/pedidos/${o.id}`} className="flex items-start justify-between gap-3 text-tinta no-underline">
                <span className="flex flex-col">
                  <span className="font-display text-[34px] leading-none font-extrabold">#{o.number}</span>
                  <span className="text-sm text-gris">{o.customerName} · {hora(o.createdAt)} · hace {espera} min</span>
                </span>
                {v ? <span className="font-display text-lg font-bold whitespace-nowrap">{pesos(o.total)}</span> : <Sello className="text-[11px]">{ESTADO_PEDIDO[o.status]}</Sello>}
              </Link>
              <ul className="punteada pt-2.5 text-[15px]">
                {o.items.map((i) => (
                  <li key={i.id}><strong className="font-display font-extrabold">{i.qty}×</strong> {i.name}{i.notes && <span className="text-gris"> ({i.notes})</span>}</li>
                ))}
              </ul>
              {o.notes && <p className="rounded-[10px] bg-mostaza-claro px-3 py-2 text-sm">Nota: {o.notes}</p>}
              {o.status === "READY" && <BotonWhatsApp href={linkAviso("order", { ...o, restaurant: r }, "READY")!}>Avisarle que está listo</BotonWhatsApp>}
              {v && (
                <ActionForm action={moverPedido} submitLabel={v.boton} buttonFull buttonClass={v.estado === "PAID" ? "btn border-verde bg-verde" : "btn"} className="flex flex-col gap-2">
                  <input type="hidden" name="id" value={o.id} />
                  <input type="hidden" name="to" value={v.sig} />
                </ActionForm>
              )}
            </li>
          );
        })}
        {pedidos.length === 0 && <li className="tarjeta text-sm text-gris">{query ? "No hay pedidos con esa búsqueda." : `No hay pedidos ${vista.label.toLowerCase()}.`}</li>}
      </ul>
      {(rol === "KITCHEN" || rol === "CASHIER") && <form action={logout}><button className="btn-claro w-full">Salir</button></form>}
    </>
  );
}
