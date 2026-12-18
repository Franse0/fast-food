import { linkAviso } from "@/lib/avisos";
import { BotonWhatsApp } from "@/components/boton-whatsapp";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { AutoRefresh } from "@/components/auto-refresh";
import { Sello } from "@/components/sello";
import { pesos, hora, isoDia } from "@/lib/formato";
import { ESTADO_PEDIDO } from "@/lib/estados";
import { logout } from "@/app/ingresar/actions";
import { cambiarPedidosAbiertos } from "../actions";
import { moverPedido } from "../dia-actions";

const VISTAS = [
  { estado: "PAID", label: "Nuevos", sig: "PREPARING", boton: "Aceptar" },
  { estado: "PREPARING", label: "En cocina", sig: "READY", boton: "Está listo" },
  { estado: "READY", label: "Listos", sig: "PICKED_UP", boton: "Lo retiraron" },
];

const METODO: Record<string, string> = { MP: "Mercado Pago", TRANSFER: "Transferencia" };

function ahora() {
  return Date.now();
}

type Pedido = Awaited<ReturnType<typeof buscar>>[number];

function buscar(restaurantId: string, query: string) {
  return db.order.findMany({
    where: {
      restaurantId,
      ...(query
        ? { OR: [{ customerName: { contains: query } }, ...(Number(query) ? [{ number: Number(query) }] : [])] }
        : { status: { in: VISTAS.map((v) => v.estado) } }),
    },
    include: { items: true },
    orderBy: { createdAt: "asc" },
    take: 150,
  });
}

function TarjetaPedido({ o, r, t, metodo }: { o: Pedido; r: { name: string }; t: number; metodo?: string }) {
  const v = VISTAS.find((x) => x.estado === o.status);
  const espera = Math.max(0, Math.floor((t - o.createdAt.getTime()) / 60_000));
  // Demorado: pasó más tiempo que el que se le prometió al cliente y todavía no está listo.
  const demorado = (o.status === "PAID" || o.status === "PREPARING") && espera > o.prepMinutes;
  const nuevo = o.status === "PAID";
  return (
    <li className={`ticket flex flex-col gap-2.5 px-4 pt-3.5 pb-8 ${demorado ? "border-t-[6px] border-rojo" : nuevo ? "border-t-[6px] border-mostaza" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <Link href={`/local/pedidos/${o.id}`} className="flex flex-col text-tinta no-underline">
          <span className="font-display text-[34px] leading-none font-extrabold">#{o.number}<span className="sr-only">, ver detalle</span></span>
          <span className="text-sm text-gris">{o.customerName} · {hora(o.createdAt)} · hace {espera} min</span>
        </Link>
        {v ? <span className="font-display text-lg font-bold whitespace-nowrap">{pesos(o.total)}</span> : <Sello className="text-[11px]">{ESTADO_PEDIDO[o.status]}</Sello>}
      </div>
      {(demorado || nuevo || metodo) && (
        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          {demorado ? (
            <span className="rounded-full bg-rojo px-2.5 py-0.5 text-white">Demorado · {espera} min</span>
          ) : nuevo ? (
            <span className="rounded-full bg-mostaza px-2.5 py-0.5 text-tinta">Nuevo</span>
          ) : null}
          {metodo && <span className="rounded-full bg-fondo px-2.5 py-0.5 text-gris">Pagó con {METODO[metodo] ?? metodo}</span>}
        </div>
      )}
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
      {v && v.estado !== "READY" && (
        <Link href={`/local/pedidos/${o.id}?rechazar=1`} className="self-center text-sm font-semibold text-rojo">Rechazar pedido…</Link>
      )}
    </li>
  );
}

export default async function PedidosPage({ searchParams }: PageProps<"/local/pedidos">) {
  const { restaurant: r, rol } = await requireLocal({ roles: ["OWNER", "MANAGER", "KITCHEN", "CASHIER"] });
  const { estado, q } = await searchParams;
  const vista = VISTAS.find((v) => v.estado === estado) ?? VISTAS[0];
  const query = typeof q === "string" ? q.trim() : "";
  const pedidos = await buscar(r.id, query);
  const pagos = await db.payment.findMany({ where: { restaurantId: r.id, kind: "ORDER", refId: { in: pedidos.map((o) => o.id) } }, select: { refId: true, method: true } });
  // La cocina no ve reservas; el resto se entera acá de las que hay para confirmar, de cualquier día.
  const reservasPendientes = rol === "KITCHEN" ? [] : await db.reservation.findMany({
    where: { restaurantId: r.id, status: "PENDING", date: { gte: new Date(ahora() - 3 * 3_600_000) } },
    orderBy: { date: "asc" },
    select: { date: true },
  });
  const metodo = (id: string) => pagos.find((p) => p.refId === id)?.method;
  const cuenta = (e: string) => pedidos.filter((o) => o.status === e).length;
  const nuevos = cuenta("PAID");
  const gestion = rol === "OWNER" || rol === "MANAGER";
  const t = ahora();
  const lista = query ? pedidos : pedidos.filter((o) => o.status === vista.estado);

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo">Pedidos</h1>
        <AutoRefresh nuevos={nuevos} boton className="hidden lg:inline-flex" />
      </header>

      {reservasPendientes.length > 0 && (
        <Link href={`/local/reservas?dia=${isoDia(reservasPendientes[0].date)}`} className="flex items-center gap-3 rounded-2xl bg-verde px-5 py-4 text-white no-underline">
          <span className="flex-1 font-display text-lg font-bold">
            {reservasPendientes.length === 1 ? "Tenés 1 reserva para confirmar" : `Tenés ${reservasPendientes.length} reservas para confirmar`}
            <span className="block font-sans text-sm font-normal text-white/85 first-letter:uppercase">
              La próxima: {reservasPendientes[0].date.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" })} a las {hora(reservasPendientes[0].date)}
            </span>
          </span>
          <span className="btn border-white bg-white px-4 text-tinta">Ver reservas</span>
        </Link>
      )}

      <section aria-label="Recepción de pedidos" className={`flex flex-wrap items-center gap-3 rounded-2xl border-l-8 bg-white px-4 py-3 ${r.ordersOpen ? "border-verde" : "border-rojo"}`}>
        <p className="flex min-w-0 flex-1 items-center gap-2 text-[15px] font-semibold">
          <span aria-hidden="true" className={`size-2.5 flex-none rounded-full ${r.ordersOpen ? "bg-verde" : "bg-rojo"}`} />
          {r.ordersOpen ? "Estás recibiendo pedidos." : "Pedidos en pausa: los clientes no pueden pedir."}
        </p>
        {gestion && (
          <form action={cambiarPedidosAbiertos}>
            <input type="hidden" name="abiertos" value={String(!r.ordersOpen)} />
            <button className={r.ordersOpen ? "btn-claro px-3.5" : "btn px-3.5"}>{r.ordersOpen ? "Pausar pedidos" : "Reanudar pedidos"}</button>
          </form>
        )}
      </section>

      {nuevos > 0 && !query && (
        <p role="status" className="rounded-[10px] bg-verde px-4 py-2.5 text-[15px] font-semibold text-white">
          {nuevos === 1 ? "Entró 1 pedido nuevo." : `Entraron ${nuevos} pedidos nuevos.`} Aceptalos para que pasen a cocina.
        </p>
      )}

      <nav aria-label="Estado" className="grid grid-cols-3 gap-1.5 lg:hidden">
        {VISTAS.map((v) => (
          <Link key={v.estado} href={`/local/pedidos?estado=${v.estado}`} aria-current={!query && v.estado === vista.estado ? "page" : undefined} className="chip justify-center no-underline">
            {v.label} {cuenta(v.estado)}
          </Link>
        ))}
      </nav>
      <form role="search" className="lg:max-w-md">
        <label htmlFor="q" className="sr-only">Buscar por número o cliente</label>
        <input id="q" className="campo" type="search" name="q" defaultValue={query} placeholder="Buscar por número o cliente" />
      </form>

      {/* Celular, o búsqueda: una lista. */}
      <ul className={`flex flex-col gap-3 ${query ? "lg:grid lg:grid-cols-3 lg:items-start" : "lg:hidden"}`}>
        {lista.map((o) => <TarjetaPedido key={o.id} o={o} r={r} t={t} metodo={metodo(o.id)} />)}
        {lista.length === 0 && <li className="tarjeta text-sm text-gris">{query ? "No hay pedidos con esa búsqueda." : `No hay pedidos ${vista.label.toLowerCase()}.`}</li>}
      </ul>

      {/* Compu: las tres columnas a la vista, cada una con su propio scroll. */}
      {!query && (
        <div className="hidden items-start gap-5 lg:grid lg:grid-cols-3">
          {VISTAS.map((v) => {
            const col = pedidos.filter((o) => o.status === v.estado);
            return (
              <section key={v.estado} aria-labelledby={`col-${v.estado}`} className="flex min-w-0 flex-col gap-3">
                <h2 id={`col-${v.estado}`} className="flex items-center justify-between font-display text-xl font-bold">
                  {v.label}
                  <span className="rounded-full bg-tinta px-2.5 text-sm text-white">{col.length}</span>
                </h2>
                <ul className="flex max-h-[calc(100vh-290px)] flex-col gap-3 overflow-y-auto pr-1">
                  {col.map((o) => <TarjetaPedido key={o.id} o={o} r={r} t={t} metodo={metodo(o.id)} />)}
                  {col.length === 0 && <li className="rounded-2xl border-2 border-dashed border-linea p-4 text-sm text-gris">No hay pedidos {v.label.toLowerCase()}.</li>}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      {(rol === "KITCHEN" || rol === "CASHIER") && <form action={logout} className="lg:hidden"><button className="btn-claro w-full">Salir</button></form>}
    </>
  );
}
